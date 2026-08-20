package web

import (
	"context"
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
