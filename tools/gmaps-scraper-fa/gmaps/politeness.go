package gmaps

import (
	"context"
	"math/rand"
	"time"
)

// minRequestDelay and maxRequestDelay bound the randomized pause inserted
// before every browser navigation. Fixed, predictable request timing is one
// of the easiest signals Google uses to flag scraping traffic, so every
// GmapJob and PlaceJob waits a random amount of time in this range before
// issuing its request.
const (
	minRequestDelay = 400 * time.Millisecond
	maxRequestDelay = 2200 * time.Millisecond
)

// politeDelay blocks for a random duration in [minRequestDelay, maxRequestDelay)
// before returning, unless ctx is cancelled first.
func politeDelay(ctx context.Context) {
	//nolint:gosec // not used for anything security sensitive, only request jitter
	d := minRequestDelay + time.Duration(rand.Int63n(int64(maxRequestDelay-minRequestDelay)))

	t := time.NewTimer(d)
	defer t.Stop()

	select {
	case <-ctx.Done():
	case <-t.C:
	}
}
