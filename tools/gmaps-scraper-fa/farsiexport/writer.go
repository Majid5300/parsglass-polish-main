package farsiexport

import (
	"context"
	"encoding/csv"
	"fmt"
	"io"
	"reflect"
	"strconv"
	"strings"
	"sync"

	"github.com/gosom/google-maps-scraper/gmaps"
	"github.com/gosom/scrapemate"
)

// utf8BOM is prepended to the CSV output so Excel and other Persian/Windows
// tools detect the UTF-8 encoding and render Persian text correctly instead
// of replacing it with question marks.
var utf8BOM = []byte{0xEF, 0xBB, 0xBF}

var csvHeader = []string{
	"نام کسب‌وکار",
	"تلفن",
	"آدرس",
	"صنف",
	"امتیاز",
	"تعداد نظرات",
	"وبسایت",
}

// Writer is a scrapemate.ResultWriter that normalizes phone numbers to the
// +98 international format, drops entries without a usable phone number,
// deduplicates entries by normalized phone number, and writes the survivors
// to both a Persian-labeled CSV (UTF-8 with BOM) and a vCard (.vcf) file.
//
// A single Writer instance is safe to run multiple times (i.e. its Run
// method may be called more than once, as scrapemateapp.Start does across
// waves): the dedup set and CSV header state persist across calls.
type Writer struct {
	mu          sync.Mutex
	csvw        *csv.Writer
	vcfw        io.Writer
	wroteHeader bool
	seenPhones  map[string]struct{}

	// perQuery tracks, per seed-query id (gmaps.Entry.ID / input_id), how
	// many entries were written and the bounding box of their coordinates.
	// It is used by the webrunner to decide whether a query hit Google's
	// ~120 results cap and needs to be split into a grid of sub-area
	// queries.
	perQuery map[string]*queryStats
}

type queryStats struct {
	count          int
	minLat, maxLat float64
	minLon, maxLon float64
	haveCoords     bool
}

// NewWriter creates a Writer that writes CSV rows to csvOut and vCard
// entries to vcfOut. It writes the CSV BOM immediately.
func NewWriter(csvOut, vcfOut io.Writer) *Writer {
	_, _ = csvOut.Write(utf8BOM)

	return &Writer{
		csvw:       csv.NewWriter(csvOut),
		vcfw:       vcfOut,
		seenPhones: make(map[string]struct{}),
		perQuery:   make(map[string]*queryStats),
	}
}

var _ scrapemate.ResultWriter = (*Writer)(nil)

func (w *Writer) Run(_ context.Context, in <-chan scrapemate.Result) error {
	for result := range in {
		entries, err := entriesFromResult(result.Data)
		if err != nil {
			return err
		}

		for _, entry := range entries {
			if err := w.writeEntry(entry); err != nil {
				return err
			}
		}
	}

	return w.csvw.Error()
}

func (w *Writer) writeEntry(entry *gmaps.Entry) error {
	w.mu.Lock()
	defer w.mu.Unlock()

	w.trackQueryStats(entry)

	phone, ok := NormalizeIranPhone(entry.Phone)
	if !ok {
		// No usable phone number: this tool exists specifically to collect
		// phone numbers, so an entry without one is not useful output.
		return nil
	}

	if _, dup := w.seenPhones[phone]; dup {
		return nil
	}

	w.seenPhones[phone] = struct{}{}

	if !w.wroteHeader {
		if err := w.csvw.Write(csvHeader); err != nil {
			return err
		}

		w.wroteHeader = true
	}

	row := []string{
		entry.Title,
		phone,
		entry.Address,
		entry.Category,
		formatRating(entry.ReviewRating),
		strconv.Itoa(entry.ReviewCount),
		entry.WebSite,
	}

	if err := w.csvw.Write(row); err != nil {
		return err
	}

	w.csvw.Flush()

	if err := w.csvw.Error(); err != nil {
		return err
	}

	return writeVCard(w.vcfw, entry, phone)
}

// trackQueryStats records the entry against its originating seed-query id
// regardless of whether it ends up in the CSV, so callers can detect a
// saturated query (Google Maps caps results at ~120-150 per search) even
// when many of those results lack a usable phone number.
func (w *Writer) trackQueryStats(entry *gmaps.Entry) {
	if entry.ID == "" {
		return
	}

	st, ok := w.perQuery[entry.ID]
	if !ok {
		st = &queryStats{}
		w.perQuery[entry.ID] = st
	}

	st.count++

	if entry.Latitude == 0 && entry.Longtitude == 0 {
		return
	}

	if !st.haveCoords {
		st.minLat, st.maxLat = entry.Latitude, entry.Latitude
		st.minLon, st.maxLon = entry.Longtitude, entry.Longtitude
		st.haveCoords = true

		return
	}

	st.minLat = min(st.minLat, entry.Latitude)
	st.maxLat = max(st.maxLat, entry.Latitude)
	st.minLon = min(st.minLon, entry.Longtitude)
	st.maxLon = max(st.maxLon, entry.Longtitude)
}

// QueryCount returns how many entries were seen (written or not) for the
// given seed-query id.
func (w *Writer) QueryCount(queryID string) int {
	w.mu.Lock()
	defer w.mu.Unlock()

	if st, ok := w.perQuery[queryID]; ok {
		return st.count
	}

	return 0
}

// QueryBounds returns the bounding box of every entry's coordinates seen for
// the given seed-query id. ok is false if no entry with coordinates was
// recorded for that query.
func (w *Writer) QueryBounds(queryID string) (minLat, minLon, maxLat, maxLon float64, ok bool) {
	w.mu.Lock()
	defer w.mu.Unlock()

	st, exists := w.perQuery[queryID]
	if !exists || !st.haveCoords {
		return 0, 0, 0, 0, false
	}

	return st.minLat, st.minLon, st.maxLat, st.maxLon, true
}

func formatRating(rating float64) string {
	if rating == 0 {
		return ""
	}

	return strconv.FormatFloat(rating, 'f', 1, 64)
}

// entriesFromResult extracts the *gmaps.Entry values out of a
// scrapemate.Result's Data field, which may hold either a single *Entry
// (from a PlaceJob) or a []*Entry (from a fast-mode SearchJob).
func entriesFromResult(data any) ([]*gmaps.Entry, error) {
	if data == nil {
		return nil, nil
	}

	if entry, ok := data.(*gmaps.Entry); ok {
		return []*gmaps.Entry{entry}, nil
	}

	v := reflect.ValueOf(data)
	if v.Kind() != reflect.Slice {
		return nil, fmt.Errorf("farsiexport: unexpected result data type %T", data)
	}

	entries := make([]*gmaps.Entry, 0, v.Len())

	for i := 0; i < v.Len(); i++ {
		entry, ok := v.Index(i).Interface().(*gmaps.Entry)
		if !ok {
			return nil, fmt.Errorf("farsiexport: unexpected result element type %T", v.Index(i).Interface())
		}

		entries = append(entries, entry)
	}

	return entries, nil
}

func writeVCard(w io.Writer, entry *gmaps.Entry, phone string) error {
	var b strings.Builder

	b.WriteString("BEGIN:VCARD\r\n")
	b.WriteString("VERSION:3.0\r\n")
	fmt.Fprintf(&b, "FN:%s\r\n", vcfEscape(entry.Title))
	fmt.Fprintf(&b, "TEL;TYPE=CELL:%s\r\n", phone)

	if entry.Address != "" {
		fmt.Fprintf(&b, "ADR;TYPE=WORK:;;%s;;;;\r\n", vcfEscape(entry.Address))
	}

	if entry.Category != "" {
		fmt.Fprintf(&b, "NOTE:%s\r\n", vcfEscape(entry.Category))
	}

	if entry.WebSite != "" {
		fmt.Fprintf(&b, "URL:%s\r\n", vcfEscape(entry.WebSite))
	}

	b.WriteString("END:VCARD\r\n")

	_, err := io.WriteString(w, b.String())

	return err
}

// vcfEscape escapes characters that are significant in vCard 3.0 text values.
func vcfEscape(s string) string {
	replacer := strings.NewReplacer(
		"\\", "\\\\",
		"\n", "\\n",
		",", "\\,",
		";", "\\;",
	)

	return replacer.Replace(s)
}
