package webrunner

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gosom/google-maps-scraper/deduper"
	"github.com/gosom/google-maps-scraper/exiter"
	"github.com/gosom/google-maps-scraper/farsiexport"
	"github.com/gosom/google-maps-scraper/runner"
	"github.com/gosom/google-maps-scraper/tlmt"
	"github.com/gosom/google-maps-scraper/web"
	"github.com/gosom/google-maps-scraper/web/sqlite"
	"github.com/gosom/scrapemate"
	"github.com/gosom/scrapemate/scrapemateapp"
	"golang.org/x/sync/errgroup"
)

type webrunner struct {
	srv       *web.Server
	svc       *web.Service
	cfg       *runner.Config
	setupMate func(context.Context, io.Writer, io.Writer, *web.Job) (mateRunner, error)
}

type mateRunner interface {
	Start(context.Context, ...scrapemate.IJob) error
	Close() error
}

func New(cfg *runner.Config) (runner.Runner, error) {
	if cfg.DataFolder == "" {
		return nil, fmt.Errorf("data folder is required")
	}

	if err := os.MkdirAll(cfg.DataFolder, os.ModePerm); err != nil {
		return nil, err
	}

	const dbfname = "jobs.db"

	dbpath := filepath.Join(cfg.DataFolder, dbfname)

	repo, err := sqlite.New(dbpath)
	if err != nil {
		return nil, err
	}

	svc := web.NewService(repo, cfg.DataFolder)

	// If the process was killed or crashed mid-job (power loss, an unstable
	// VPN connection, etc.), any job still marked "working" from a previous
	// run would otherwise be stuck forever: the ticker in work() only ever
	// picks up "pending" jobs. Resetting them to "pending" here makes the
	// job restart automatically the next time the web server boots, which
	// is the resume/checkpoint behaviour surfaced in the UI.
	if err := resumeInterruptedJobs(context.Background(), svc); err != nil {
		return nil, err
	}

	srv, err := web.New(svc, cfg.Addr)
	if err != nil {
		return nil, err
	}

	ans := webrunner{
		srv:       srv,
		svc:       svc,
		cfg:       cfg,
		setupMate: defaultSetupMate(cfg),
	}

	return &ans, nil
}

// resumeInterruptedJobs resets any job left in the "working" status back to
// "pending" so it gets picked up and restarted by the normal job loop.
func resumeInterruptedJobs(ctx context.Context, svc *web.Service) error {
	jobs, err := svc.All(ctx)
	if err != nil {
		return err
	}

	for i := range jobs {
		if jobs[i].Status != web.StatusWorking {
			continue
		}

		jobs[i].Status = web.StatusPending

		if err := svc.Update(ctx, &jobs[i]); err != nil {
			return err
		}

		log.Printf("resuming interrupted job %s", jobs[i].ID)
	}

	return nil
}

func (w *webrunner) Run(ctx context.Context) error {
	egroup, ctx := errgroup.WithContext(ctx)

	egroup.Go(func() error {
		return w.work(ctx)
	})

	egroup.Go(func() error {
		return w.srv.Start(ctx)
	})

	return egroup.Wait()
}

func (w *webrunner) Close(context.Context) error {
	return nil
}

func (w *webrunner) work(ctx context.Context) error {
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return nil
		case <-ticker.C:
			jobs, err := w.svc.SelectPending(ctx)
			if err != nil {
				return err
			}

			for i := range jobs {
				select {
				case <-ctx.Done():
					return nil
				default:
					t0 := time.Now().UTC()
					if err := w.scrapeJob(ctx, &jobs[i]); err != nil {
						params := map[string]any{
							"job_count": len(jobs[i].Data.Keywords),
							"duration":  time.Now().UTC().Sub(t0).String(),
							"error":     err.Error(),
						}

						evt := tlmt.NewEvent("web_runner", params)

						_ = runner.Telemetry().Send(ctx, evt)

						log.Printf("error scraping job %s: %v", jobs[i].ID, err)
					} else {
						params := map[string]any{
							"job_count": len(jobs[i].Data.Keywords),
							"duration":  time.Now().UTC().Sub(t0).String(),
						}

						_ = runner.Telemetry().Send(ctx, tlmt.NewEvent("web_runner", params))

						log.Printf("job %s scraped successfully", jobs[i].ID)
					}
				}
			}
		}
	}
}

func (w *webrunner) scrapeJob(ctx context.Context, job *web.Job) error {
	job.Status = web.StatusWorking

	err := w.svc.Update(ctx, job)
	if err != nil {
		return err
	}

	if len(job.Data.Keywords) == 0 {
		job.Status = web.StatusFailed

		return w.svc.Update(ctx, job)
	}

	outpath := filepath.Join(w.cfg.DataFolder, job.ID+".csv")

	outfile, err := os.Create(outpath)
	if err != nil {
		return err
	}

	defer func() {
		_ = outfile.Close()
	}()

	vcfpath := filepath.Join(w.cfg.DataFolder, job.ID+".vcf")

	vcffile, err := os.Create(vcfpath)
	if err != nil {
		return err
	}

	defer func() {
		_ = vcffile.Close()
	}()

	setupMate := w.setupMate
	if setupMate == nil {
		setupMate = defaultSetupMate(w.cfg)
	}

	mate, err := setupMate(ctx, outfile, vcffile, job)
	if err != nil {
		job.Status = web.StatusFailed

		err2 := w.svc.Update(ctx, job)
		if err2 != nil {
			log.Printf("failed to update job status: %v", err2)
		}

		return err
	}

	defer mate.Close()

	var coords string
	if job.Data.Lat != "" && job.Data.Lon != "" {
		coords = job.Data.Lat + "," + job.Data.Lon
	}

	dedup := deduper.New()
	exitMonitor := exiter.New()

	// Every keyword line is tagged with its index as a stable id
	// ("keyword#!#0", "keyword#!#1", ...). PlaceJob copies its parent
	// GmapJob's id into Entry.ID (the CSV's "input_id" column), so the
	// farsiexport.Writer can later group results back to the keyword that
	// produced them and detect a saturated query for auto-splitting.
	var indexedKeywords strings.Builder

	for i, kw := range job.Data.Keywords {
		fmt.Fprintf(&indexedKeywords, "%s#!#%d\n", kw, i)
	}

	seedJobs, err := runner.CreateSeedJobs(
		job.Data.FastMode,
		job.Data.Lang,
		strings.NewReader(indexedKeywords.String()),
		job.Data.Depth,
		job.Data.Email,
		coords,
		job.Data.Zoom,
		func() float64 {
			if job.Data.Radius <= 0 {
				return 10000 // 10 km
			}

			return float64(job.Data.Radius)
		}(),
		dedup,
		exitMonitor,
		w.cfg.ExtraReviews || job.Data.ExtraReviews,
	)
	if err != nil {
		job.Status = web.StatusFailed

		err2 := w.svc.Update(ctx, job)
		if err2 != nil {
			log.Printf("failed to update job status: %v", err2)
		}

		return err
	}

	if len(seedJobs) > 0 {
		exitMonitor.SetSeedCount(len(seedJobs))

		allowedSeconds := max(60, len(seedJobs)*10*job.Data.Depth/50+120)

		if job.Data.MaxTime > 0 {
			if job.Data.MaxTime.Seconds() < 180 {
				allowedSeconds = 180
			} else {
				allowedSeconds = int(job.Data.MaxTime.Seconds())
			}
		}

		log.Printf("running job %s with %d seed jobs and %d allowed seconds", job.ID, len(seedJobs), allowedSeconds)

		mateCtx, cancel := context.WithTimeout(ctx, time.Duration(allowedSeconds)*time.Second)
		defer cancel()

		exitMonitor.SetCancelFunc(cancel)

		go exitMonitor.Run(mateCtx)

		err = mate.Start(mateCtx, seedJobs...)
		if err != nil && !errors.Is(err, context.DeadlineExceeded) && !errors.Is(err, context.Canceled) {
			cancel()

			job.Status = web.StatusFailed

			err2 := w.svc.Update(ctx, job)
			if err2 != nil {
				log.Printf("failed to update job status: %v", err2)
			}

			return err
		}

		cancel()

		w.runSplitJobsIfSaturated(ctx, job, mate, dedup)
	}

	job.Status = web.StatusOK

	return w.svc.Update(ctx, job)
}

// runSplitJobsIfSaturated runs a second scraping wave for any keyword whose
// first-wave result count suggests it hit Google Maps' ~120-150 results
// cap (see buildSplitJobs). It is a best-effort follow-up: any error is
// logged rather than failing the whole job, since the first wave already
// produced usable results.
func (w *webrunner) runSplitJobsIfSaturated(
	ctx context.Context,
	job *web.Job,
	mate mateRunner,
	dedup deduper.Deduper,
) {
	stats, ok := mate.(queryStatsProvider)
	if !ok {
		return
	}

	splitExit := exiter.New()

	splitJobs := buildSplitJobs(
		job.Data.Keywords,
		job.Data.Lang,
		job.Data.Depth,
		job.Data.Email,
		w.cfg.ExtraReviews || job.Data.ExtraReviews,
		dedup,
		splitExit,
		stats,
	)
	if len(splitJobs) == 0 {
		return
	}

	splitExit.SetSeedCount(len(splitJobs))

	log.Printf("job %s: %d keyword(s) hit Google's results cap, running %d sub-area queries", job.ID, countSaturatedKeywords(job.Data.Keywords, stats), len(splitJobs))

	const minSplitSeconds = 180

	allowedSeconds := max(minSplitSeconds, len(splitJobs)*10*job.Data.Depth/50+120)

	splitCtx, cancel := context.WithTimeout(ctx, time.Duration(allowedSeconds)*time.Second)
	defer cancel()

	splitExit.SetCancelFunc(cancel)

	go splitExit.Run(splitCtx)

	if err := mate.Start(splitCtx, splitJobs...); err != nil &&
		!errors.Is(err, context.DeadlineExceeded) && !errors.Is(err, context.Canceled) {
		log.Printf("job %s: sub-area scraping failed: %v", job.ID, err)
	}
}

func countSaturatedKeywords(keywords []string, stats queryStatsProvider) int {
	n := 0

	for i := range keywords {
		if stats.QueryCount(fmt.Sprintf("%d", i)) >= splitResultThreshold {
			n++
		}
	}

	return n
}

// mateWithFarsiWriter decorates a mateRunner with the farsiexport.Writer it
// was configured with, so callers can query per-keyword result counts and
// coordinate bounds (via queryStatsProvider) to decide whether a query
// needs to be split into sub-area queries.
type mateWithFarsiWriter struct {
	mateRunner

	writer *farsiexport.Writer
}

func (m *mateWithFarsiWriter) QueryCount(queryID string) int {
	return m.writer.QueryCount(queryID)
}

func (m *mateWithFarsiWriter) QueryBounds(queryID string) (minLat, minLon, maxLat, maxLon float64, ok bool) {
	return m.writer.QueryBounds(queryID)
}

func defaultSetupMate(cfg *runner.Config) func(context.Context, io.Writer, io.Writer, *web.Job) (mateRunner, error) {
	return func(_ context.Context, csvOut, vcfOut io.Writer, job *web.Job) (mateRunner, error) {
		opts := []func(*scrapemateapp.Config) error{
			scrapemateapp.WithConcurrency(cfg.Concurrency),
			scrapemateapp.WithExitOnInactivity(time.Minute * 3),
		}

		if !job.Data.FastMode {
			opts = append(opts,
				scrapemateapp.WithJS(scrapemateapp.DisableImages()),
			)
		} else {
			opts = append(opts,
				scrapemateapp.WithStealth("firefox"),
			)
		}

		opts = runner.AppendBrowserCapacityOptions(opts, cfg)

		hasProxy := false

		if len(cfg.Proxies) > 0 {
			opts = append(opts, scrapemateapp.WithProxies(cfg.Proxies))
			hasProxy = true
		} else if len(job.Data.Proxies) > 0 {
			opts = append(opts,
				scrapemateapp.WithProxies(job.Data.Proxies),
			)
			hasProxy = true
		}

		if !cfg.DisablePageReuse {
			opts = append(opts,
				scrapemateapp.WithPageReuseLimit(2),
				scrapemateapp.WithBrowserReuseLimit(200),
			)
		}

		log.Printf("job %s has proxy: %v", job.ID, hasProxy)

		farsiWriter := farsiexport.NewWriter(csvOut, vcfOut)

		writers := []scrapemate.ResultWriter{farsiWriter}

		matecfg, err := scrapemateapp.NewConfig(
			writers,
			opts...,
		)
		if err != nil {
			return nil, err
		}

		app, err := scrapemateapp.NewScrapeMateApp(matecfg)
		if err != nil {
			return nil, err
		}

		return &mateWithFarsiWriter{mateRunner: app, writer: farsiWriter}, nil
	}
}
