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
		{"98 no plus", "989123456789", "+989123456789", true},
		{"bare subscriber", "9123456789", "+989123456789", true},
		{"landline with area code", "021-88776655", "+982188776655", true},
		{"persian digits", "۰۹۱۲۳۴۵۶۷۸۹", "+989123456789", true},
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
