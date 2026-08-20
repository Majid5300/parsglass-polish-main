// Package farsiexport post-processes scraped Google Maps entries for Iranian
// users: it normalizes phone numbers to the +98 international format,
// deduplicates records by phone number, and writes the results as a
// Persian-labeled UTF-8 (with BOM) CSV plus a matching vCard (.vcf) file.
package farsiexport

import (
	"strings"
)

// persianDigits and arabicDigits map the Persian and Arabic-Indic digit
// glyphs (as commonly found in Google Maps' Persian-language results) to
// plain ASCII digits.
var digitReplacer = strings.NewReplacer(
	"۰", "0", "۱", "1", "۲", "2", "۳", "3", "۴", "4",
	"۵", "5", "۶", "6", "۷", "7", "۸", "8", "۹", "9",
	"٠", "0", "١", "1", "٢", "2", "٣", "3", "٤", "4",
	"٥", "5", "٦", "6", "٧", "7", "٨", "8", "٩", "9",
)

// minSubscriberDigits and maxSubscriberDigits bound the digits that remain
// after the +98 country code (or leading trunk 0) is removed. Iranian mobile
// numbers are 10 digits (9xxxxxxxxx); landlines can be a couple of digits
// shorter once the local area code is included. Anything outside this range
// is treated as garbage rather than a real phone number.
const (
	minSubscriberDigits = 6
	maxSubscriberDigits = 11
)

// NormalizeIranPhone converts a raw phone string scraped from Google Maps
// into the international "+98XXXXXXXXXX" format (no spaces or other
// characters). It returns ok=false when raw does not contain anything that
// looks like a usable phone number.
func NormalizeIranPhone(raw string) (normalized string, ok bool) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", false
	}

	// A field can contain more than one number (e.g. "021-123 / 0912-456");
	// only the first one is used.
	if idx := strings.IndexAny(raw, "/,،|"); idx != -1 {
		raw = raw[:idx]
	}

	raw = digitReplacer.Replace(raw)

	digits := extractDigits(raw)
	if digits == "" {
		return "", false
	}

	subscriber, matched := stripKnownPrefix(digits)
	if !matched {
		subscriber = digits
	}

	if len(subscriber) < minSubscriberDigits || len(subscriber) > maxSubscriberDigits {
		return "", false
	}

	return "+98" + subscriber, true
}

// extractDigits keeps only ASCII digits from s.
func extractDigits(s string) string {
	var b strings.Builder

	for _, r := range s {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}

	return b.String()
}

// stripKnownPrefix removes an Iranian country-code / trunk prefix from a
// digit-only string, returning the bare subscriber number. matched is false
// when no known prefix was found, in which case digits is assumed to
// already be a bare subscriber number (e.g. "912xxxxxxx" without the
// leading 0).
func stripKnownPrefix(digits string) (subscriber string, matched bool) {
	switch {
	case strings.HasPrefix(digits, "0098"):
		return strings.TrimPrefix(digits[4:], "0"), true
	case strings.HasPrefix(digits, "98"):
		return strings.TrimPrefix(digits[2:], "0"), true
	case strings.HasPrefix(digits, "0"):
		return digits[1:], true
	default:
		return digits, false
	}
}
