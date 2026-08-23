package web

import (
	"bytes"
	"context"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

type memRepo struct {
	jobs map[string]Job
}

func (r *memRepo) Get(_ context.Context, id string) (Job, error) {
	j, ok := r.jobs[id]
	if !ok {
		return Job{}, ErrNotFound
	}

	return j, nil
}

func (r *memRepo) Create(_ context.Context, job *Job) error {
	if r.jobs == nil {
		r.jobs = make(map[string]Job)
	}

	r.jobs[job.ID] = *job

	return nil
}

func (r *memRepo) Delete(_ context.Context, id string) error {
	delete(r.jobs, id)
	return nil
}

func (r *memRepo) Select(_ context.Context, params SelectParams) ([]Job, error) {
	var out []Job

	for _, j := range r.jobs {
		if params.Status == "" || j.Status == params.Status {
			out = append(out, j)
		}
	}

	return out, nil
}

func (r *memRepo) Update(_ context.Context, job *Job) error {
	r.jobs[job.ID] = *job
	return nil
}

func postForm(t *testing.T, srv *Server, form url.Values) *httptest.ResponseRecorder {
	t.Helper()

	req := httptest.NewRequest(http.MethodPost, "/scrape", strings.NewReader(form.Encode()))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	rec := httptest.NewRecorder()
	srv.scrape(rec, req)

	return rec
}

// postMultipartForm posts fields exactly the way a browser encodes
// `fetch('/scrape', {method: 'POST', body: new FormData(form)})` -- i.e.
// what app.js actually sends -- as opposed to postForm's
// application/x-www-form-urlencoded body, which no real submission through
// the UI ever produces.
func postMultipartForm(t *testing.T, srv *Server, fields map[string]string) *httptest.ResponseRecorder {
	t.Helper()

	var buf bytes.Buffer

	mw := multipart.NewWriter(&buf)

	for k, v := range fields {
		if err := mw.WriteField(k, v); err != nil {
			t.Fatalf("WriteField(%q): %v", k, err)
		}
	}

	if err := mw.Close(); err != nil {
		t.Fatalf("close multipart writer: %v", err)
	}

	req := httptest.NewRequest(http.MethodPost, "/scrape", &buf)
	req.Header.Set("Content-Type", mw.FormDataContentType())

	rec := httptest.NewRecorder()
	srv.scrape(rec, req)

	return rec
}

func TestScrapeAcceptsMultipartFormData(t *testing.T) {
	repo := &memRepo{}
	svc := NewService(repo, t.TempDir())

	srv, err := New(svc, ":0")
	if err != nil {
		t.Fatalf("New: %v", err)
	}

	rec := postMultipartForm(t, srv, map[string]string{
		"name":     "test-multipart",
		"city":     "تهران",
		"category": "کافه",
		"maxtime":  "5m",
		"depth":    "10",
		"proxies":  "",
	})

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for a multipart/form-data submission (what the browser actually sends), got %d: %s", rec.Code, rec.Body.String())
	}

	if len(repo.jobs) != 1 {
		t.Fatalf("expected 1 job to be created, got %d", len(repo.jobs))
	}

	for _, job := range repo.jobs {
		if job.Name != "test-multipart" {
			t.Fatalf("name = %q, want %q", job.Name, "test-multipart")
		}

		want := []string{"کافه تهران"}
		if len(job.Data.Keywords) != len(want) || job.Data.Keywords[0] != want[0] {
			t.Fatalf("keywords = %v, want %v", job.Data.Keywords, want)
		}

		if job.Data.Depth != 10 {
			t.Fatalf("depth = %d, want 10", job.Data.Depth)
		}

		if job.Data.MaxTime.String() != "5m0s" {
			t.Fatalf("maxTime = %v, want 5m0s", job.Data.MaxTime)
		}
	}
}

func TestScrapeBuildsCityCategoryCrossProduct(t *testing.T) {
	repo := &memRepo{}
	svc := NewService(repo, t.TempDir())

	srv, err := New(svc, ":0")
	if err != nil {
		t.Fatalf("New: %v", err)
	}

	form := url.Values{
		"name":     {"test"},
		"city":     {"تهران\nاصفهان"},
		"category": {"کافه"},
		"maxtime":  {"5m"},
		"depth":    {"10"},
	}

	rec := postForm(t, srv, form)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
	}

	if len(repo.jobs) != 1 {
		t.Fatalf("expected 1 job to be created, got %d", len(repo.jobs))
	}

	for _, job := range repo.jobs {
		want := []string{"کافه تهران", "کافه اصفهان"}
		if len(job.Data.Keywords) != len(want) {
			t.Fatalf("expected %d keywords, got %v", len(want), job.Data.Keywords)
		}

		for i, k := range want {
			if job.Data.Keywords[i] != k {
				t.Fatalf("keyword[%d] = %q, want %q", i, job.Data.Keywords[i], k)
			}
		}

		if job.Data.Lang != "fa" {
			t.Fatalf("expected lang fa, got %q", job.Data.Lang)
		}
	}
}

func TestScrapeRejectsMissingCityOrCategory(t *testing.T) {
	svc := NewService(&memRepo{}, t.TempDir())

	srv, err := New(svc, ":0")
	if err != nil {
		t.Fatalf("New: %v", err)
	}

	rec := postForm(t, srv, url.Values{"category": {"کافه"}, "maxtime": {"5m"}, "depth": {"10"}})
	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("missing city: expected 422, got %d", rec.Code)
	}

	rec = postForm(t, srv, url.Values{"city": {"تهران"}, "maxtime": {"5m"}, "depth": {"10"}})
	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("missing category: expected 422, got %d", rec.Code)
	}
}

func TestScrapeRejectsTooManyQueries(t *testing.T) {
	svc := NewService(&memRepo{}, t.TempDir())

	srv, err := New(svc, ":0")
	if err != nil {
		t.Fatalf("New: %v", err)
	}

	cities := make([]string, 10)
	for i := range cities {
		cities[i] = "city"
	}

	categories := make([]string, 10)
	for i := range categories {
		categories[i] = "category"
	}

	form := url.Values{
		"city":     {strings.Join(cities, "\n")},
		"category": {strings.Join(categories, "\n")},
		"maxtime":  {"5m"},
		"depth":    {"10"},
	}

	rec := postForm(t, srv, form)
	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("expected 422 for 100 queries, got %d: %s", rec.Code, rec.Body.String())
	}
}
