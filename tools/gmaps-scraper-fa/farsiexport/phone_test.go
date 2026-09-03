package farsiexport

import "testing"

func TestNormalizeIranPhone(t *testing.T) {
	t.Parallel()

	cases := []struct {
		name   string
		raw    string
		want   string
		wantOK bool
	}{
		{"domestic mobile", "0912 345 6789", "+989123456789", true},
		{"domestic mobile no spaces", "09123456789", "+989123456789", true},
		{"domestic mobile with dashes", "0912-345-6789", "+989123456789", true},
		{"already international", "+989123456789", "+989123456789", true},
		{"00 country code", "0098 912 345 6789", "+989123456789", true},
		// "98" at the start of a bare digit string (no leading "+" or "00")
		// is deliberately NOT treated as a country code: Rightel's real
		// mobile prefix is 0989, so a number like "9891234567" written
		// without its leading 0 is a complete, valid subscriber number, not
		// a truncated one with "98" stripped as a country code. Google Maps
		// never renders a number this way in practice (always either a
		// leading 0 or a "+"), so rejecting the ambiguous case is the safe
		// choice over risking silent corruption of a real Rightel number.
		{"98 no plus is ambiguous, rejected", "989123456789", "", false},
		{"bare Rightel mobile without leading 0", "9891234567", "+989891234567", true},
		{"Rightel mobile, proper +98 form", "+989891234567", "+989891234567", true},
		{"Rightel mobile, proper local form", "0989 123 4567", "+989891234567", true},
		{"bare subscriber", "9123456789", "+989123456789", true},
		{"landline with area code", "021-88776655", "+982188776655", true},
		{"landline with internal space", "021 8877 6655", "+982188776655", true},
		{"small city landline", "035-32224455", "+983532224455", true},
		{"persian digits", "۰۹۱۲۳۴۵۶۷۸۹", "+989123456789", true},
		{"bidi marks around mobile number", "‎0912 345 6789‏", "+989123456789", true},
		{"empty", "", "", false},
		{"garbage", "call us", "", false},
		{"too short", "0912", "", false},
	}

	for _, c := range cases {
		c := c

		t.Run(c.name, func(t *testing.T) {
			t.Parallel()

			got, ok := NormalizeIranPhone(c.raw)
			if ok != c.wantOK {
				t.Fatalf("NormalizeIranPhone(%q) ok = %v, want %v", c.raw, ok, c.wantOK)
			}

			if ok && got != c.want {
				t.Fatalf("NormalizeIranPhone(%q) = %q, want %q", c.raw, got, c.want)
			}
		})
	}
}
