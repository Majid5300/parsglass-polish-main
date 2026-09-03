package farsiexport

import (
	"bytes"
	"context"
	"strings"
	"testing"

	"github.com/gosom/google-maps-scraper/gmaps"
	"github.com/gosom/scrapemate"
)

func TestWriterDedupAndBOM(t *testing.T) {
	t.Parallel()

	var csvBuf, vcfBuf bytes.Buffer

	w := NewWriter(&csvBuf, &vcfBuf)

	in := make(chan scrapemate.Result, 4)
	in <- scrapemate.Result{Data: &gmaps.Entry{ID: "0", Title: "کافه اول", Phone: "0912 111 2222", Address: "تهران", Category: "کافه"}}
	in <- scrapemate.Result{Data: &gmaps.Entry{ID: "0", Title: "کافه اول - تکراری", Phone: "+989121112222", Address: "تهران", Category: "کافه"}}
	in <- scrapemate.Result{Data: &gmaps.Entry{ID: "0", Title: "بدون تلفن", Phone: "", Address: "تهران", Category: "کافه"}}
	in <- scrapemate.Result{Data: []*gmaps.Entry{{ID: "1", Title: "نانوایی دوم", Phone: "0912 333 4444", Address: "اصفهان", Category: "نانوایی"}}}
	close(in)

	if err := w.Run(context.Background(), in); err != nil {
		t.Fatalf("Run: %v", err)
	}

	out := csvBuf.Bytes()

	if !bytes.HasPrefix(out, utf8BOM) {
		t.Fatalf("csv output missing UTF-8 BOM")
	}

	body := string(out[len(utf8BOM):])

	lines := strings.Split(strings.TrimRight(body, "\r\n"), "\n")
	if len(lines) != 3 {
		t.Fatalf("expected 1 header + 2 data rows, got %d lines: %q", len(lines), body)
	}

	if !strings.Contains(lines[1], "+989121112222") {
		t.Fatalf("first row missing normalized phone: %q", lines[1])
	}

	if strings.Contains(body, "تکراری") {
		t.Fatalf("duplicate phone entry should have been dropped: %q", body)
	}

	if strings.Contains(body, "بدون تلفن") {
		t.Fatalf("entry without a phone number should have been dropped: %q", body)
	}

	vcf := vcfBuf.String()
	if strings.Count(vcf, "BEGIN:VCARD") != 2 {
		t.Fatalf("expected 2 vcards, got: %q", vcf)
	}

	if !strings.Contains(vcf, "TEL;TYPE=CELL:+989123334444") {
		t.Fatalf("vcard missing normalized phone: %q", vcf)
	}
}
