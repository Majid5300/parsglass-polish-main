package webrunner

import (
	"testing"

	"github.com/gosom/google-maps-scraper/deduper"
)

type fakeStats struct {
	counts map[string]int
	bounds map[string][4]float64
}

func (f fakeStats) QueryCount(id string) int {
	return f.counts[id]
}

func (f fakeStats) QueryBounds(id string) (minLat, minLon, maxLat, maxLon float64, ok bool) {
	b, ok := f.bounds[id]
	if !ok {
		return 0, 0, 0, 0, false
	}

	return b[0], b[1], b[2], b[3], true
}

func TestBuildSplitJobsSkipsUnsaturatedKeywords(t *testing.T) {
	t.Parallel()

	stats := fakeStats{counts: map[string]int{"0": 5}}

	jobs := buildSplitJobs([]string{"cafe tehran"}, "fa", 10, false, false, deduper.New(), nil, stats)
	if len(jobs) != 0 {
		t.Fatalf("expected no split jobs for an unsaturated keyword, got %d", len(jobs))
	}
}

func TestBuildSplitJobsSkipsWithoutCoordinates(t *testing.T) {
	t.Parallel()

	stats := fakeStats{counts: map[string]int{"0": 200}}

	jobs := buildSplitJobs([]string{"cafe tehran"}, "fa", 10, false, false, deduper.New(), nil, stats)
	if len(jobs) != 0 {
		t.Fatalf("expected no split jobs without coordinate bounds, got %d", len(jobs))
	}
}

func TestBuildSplitJobsGeneratesGridForSaturatedKeyword(t *testing.T) {
	t.Parallel()

	stats := fakeStats{
		counts: map[string]int{"0": 130, "1": 4},
		bounds: map[string][4]float64{
			// A ~10x10km spread of results around Tehran.
			"0": {35.65, 51.30, 35.75, 51.45},
		},
	}

	jobs := buildSplitJobs([]string{"cafe tehran", "cafe isfahan"}, "fa", 10, false, false, deduper.New(), nil, stats)
	if len(jobs) < 2 {
		t.Fatalf("expected multiple grid cell jobs for the saturated keyword, got %d", len(jobs))
	}

	if len(jobs) > maxSplitCells {
		t.Fatalf("split jobs exceeded maxSplitCells: %d > %d", len(jobs), maxSplitCells)
	}
}

func TestPaddedBoundingBoxRejectsDegenerateBox(t *testing.T) {
	t.Parallel()

	if _, ok := paddedBoundingBox(35.7, 51.4, 35.7, 51.4); !ok {
		t.Fatalf("expected a single point to still produce a valid padded box")
	}

	if _, ok := paddedBoundingBox(100, 51.4, 35.7, 51.4); ok {
		t.Fatalf("expected an invalid latitude range to be rejected after clamping")
	}
}
