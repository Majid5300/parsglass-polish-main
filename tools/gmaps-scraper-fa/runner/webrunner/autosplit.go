package webrunner

import (
	"strconv"

	"github.com/google/uuid"
	"github.com/gosom/scrapemate"

	"github.com/gosom/google-maps-scraper/deduper"
	"github.com/gosom/google-maps-scraper/exiter"
	"github.com/gosom/google-maps-scraper/gmaps"
	"github.com/gosom/google-maps-scraper/grid"
)

// splitResultThreshold is how many results a single keyword query needs to
// have returned before it is treated as "saturated" and worth splitting
// into smaller sub-area queries. Google Maps caps a single search at
// roughly 120-150 results, so we split a bit before that ceiling to make
// sure we don't silently lose businesses that would have appeared just
// past the cutoff.
const splitResultThreshold = 110

// splitCellSizeKm is the size of each sub-area grid cell used when
// re-querying a saturated keyword.
const splitCellSizeKm = 2.5

// maxSplitCells caps how many sub-area queries a single saturated keyword
// can expand into, so a very sparse/large bounding box can't blow up the
// job into thousands of extra requests.
const maxSplitCells = 25

// splitZoom is the Google Maps zoom level used for the generated sub-area
// (grid cell) searches.
const splitZoom = 15

// queryStatsProvider is implemented by a mateRunner that also tracks, per
// seed-query id, how many results it produced and where they were located.
// defaultSetupMate's farsiexport.Writer implements it; it is looked up via
// a type assertion so tests that stub out setupMate with a bare mateRunner
// keep working unchanged.
type queryStatsProvider interface {
	QueryCount(queryID string) int
	QueryBounds(queryID string) (minLat, minLon, maxLat, maxLon float64, ok bool)
}

// buildSplitJobs inspects, for every keyword in keywords (whose seed-query
// id is its index, see scrapeJob), whether the first wave of scraping hit
// the Google Maps results cap. For every saturated keyword it computes the
// bounding box of the places actually found and generates a grid of
// smaller-area follow-up queries covering that box, so businesses beyond
// the cap can still be discovered.
func buildSplitJobs(
	keywords []string,
	langCode string,
	maxDepth int,
	email bool,
	extraReviews bool,
	dedup deduper.Deduper,
	exitMonitor exiter.Exiter,
	stats queryStatsProvider,
) []scrapemate.IJob {
	var jobs []scrapemate.IJob

	for i, keyword := range keywords {
		queryID := strconv.Itoa(i)

		if stats.QueryCount(queryID) < splitResultThreshold {
			continue
		}

		minLat, minLon, maxLat, maxLon, ok := stats.QueryBounds(queryID)
		if !ok {
			continue
		}

		bbox, ok := paddedBoundingBox(minLat, minLon, maxLat, maxLon)
		if !ok {
			continue
		}

		cells := grid.GenerateCells(bbox, splitCellSizeKm)
		if len(cells) < 2 {
			// The results were too tightly clustered to usefully subdivide.
			continue
		}

		if len(cells) > maxSplitCells {
			cells = cells[:maxSplitCells]
		}

		for _, cell := range cells {
			opts := []gmaps.GmapJobOptions{}

			if dedup != nil {
				opts = append(opts, gmaps.WithDeduper(dedup))
			}

			if exitMonitor != nil {
				opts = append(opts, gmaps.WithExitMonitor(exitMonitor))
			}

			if extraReviews {
				opts = append(opts, gmaps.WithExtraReviews())
			}

			cellID := queryID + "-grid-" + uuid.New().String()

			job := gmaps.NewGmapJob(cellID, langCode, keyword, maxDepth, email, cell.GeoCoordinates(), splitZoom, opts...)

			jobs = append(jobs, job)
		}
	}

	return jobs
}

// paddedBoundingBox expands the bounding box of the observed results by a
// small margin (so the grid also covers just past where results were
// found) and rejects degenerate boxes (e.g. all results at the same point).
func paddedBoundingBox(minLat, minLon, maxLat, maxLon float64) (grid.BoundingBox, bool) {
	const (
		paddingRatio  = 0.2
		minPaddingDeg = 0.01 // roughly 1km
	)

	latSpan := maxLat - minLat
	lonSpan := maxLon - minLon

	latPad := latSpan*paddingRatio + minPaddingDeg
	lonPad := lonSpan*paddingRatio + minPaddingDeg

	bbox := grid.BoundingBox{
		MinLat: minLat - latPad,
		MaxLat: maxLat + latPad,
		MinLon: minLon - lonPad,
		MaxLon: maxLon + lonPad,
	}

	if bbox.MinLat < -90 {
		bbox.MinLat = -90
	}

	if bbox.MaxLat > 90 {
		bbox.MaxLat = 90
	}

	if bbox.MinLon < -180 {
		bbox.MinLon = -180
	}

	if bbox.MaxLon > 180 {
		bbox.MaxLon = 180
	}

	if bbox.MinLat >= bbox.MaxLat || bbox.MinLon >= bbox.MaxLon {
		return grid.BoundingBox{}, false
	}

	return bbox, true
}
