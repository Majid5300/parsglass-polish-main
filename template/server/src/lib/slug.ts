/**
 * URL slug helper. Keeps Persian/Arabic letters (they are valid in URLs once
 * percent-encoded and read far better than transliteration) and collapses
 * everything else to hyphens.
 */
export function slugify(input: string): string {
  return (
    input
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, "-")
      // Latin, digits, hyphen, and the Arabic/Persian block
      .replace(/[^a-z0-9؀-ۿ-]/g, "")
      .replace(/-{2,}/g, "-")
      .replace(/^-|-$/g, "") || "item"
  );
}

/** Appends `-2`, `-3`, … until the slug is unique against `taken`. */
export function uniqueSlug(base: string, taken: Set<string>): string {
  const root = slugify(base);
  if (!taken.has(root)) return root;
  let n = 2;
  while (taken.has(`${root}-${n}`)) n += 1;
  return `${root}-${n}`;
}
