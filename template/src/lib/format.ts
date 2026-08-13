/**
 * Display formatting helpers.
 *
 * Everything renders Latin digits with `en-US` grouping on purpose: they are
 * unambiguous inside an RTL layout and are what most Iranian storefronts use
 * for prices. Switch the locale here to move the whole app to Persian digits.
 */

const NUMBER_LOCALE = "en-US";

/** Money, stored as an integer and rendered without a fraction part. */
export function formatPrice(amount: number): string {
  return Math.round(amount).toLocaleString(NUMBER_LOCALE);
}

export function formatNumber(value: number): string {
  return value.toLocaleString(NUMBER_LOCALE);
}

export function formatDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(NUMBER_LOCALE, {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return `${formatDate(date)} · ${date.toLocaleTimeString(NUMBER_LOCALE, {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

/** Percentage saved vs. the struck-through compare-at price. */
export function discountPercent(price: number, compareAt?: number | null): number | null {
  if (!compareAt || compareAt <= price) return null;
  return Math.round(((compareAt - price) / compareAt) * 100);
}
