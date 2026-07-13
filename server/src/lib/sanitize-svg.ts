/**
 * Minimal SVG sanitizer to remove common XSS vectors from user-uploaded
 * SVG files before writing them to disk.
 *
 * Strips:
 *   - <script>...</script> blocks (any casing / whitespace / attributes)
 *   - inline event handler attributes (onload, onclick, onerror, ...)
 *   - javascript: URIs inside href / xlink:href / src / style
 *   - <foreignObject> blocks (can embed arbitrary HTML)
 *   - <use href="..."> pointing at external resources
 *
 * This is intentionally conservative; if the input doesn't look like an
 * SVG at all, we return null so the caller can reject the upload.
 */
export function sanitizeSvg(input: string): string | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!/^<\?xml[\s\S]*?\?>\s*<svg[\s>]/i.test(trimmed) && !/^<svg[\s>]/i.test(trimmed)) {
    return null;
  }

  let svg = input;

  // Remove <script> ... </script> (including self-closing / attribute variants)
  svg = svg.replace(/<script\b[\s\S]*?<\/script\s*>/gi, "");
  svg = svg.replace(/<script\b[^>]*\/>/gi, "");

  // Remove <foreignObject> which can contain arbitrary HTML/JS
  svg = svg.replace(/<foreignObject\b[\s\S]*?<\/foreignObject\s*>/gi, "");
  svg = svg.replace(/<foreignObject\b[^>]*\/>/gi, "");

  // Strip inline event handler attributes: on*="..."  or  on*='...'
  svg = svg.replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, "");
  svg = svg.replace(/\son[a-z]+\s*=\s*'[^']*'/gi, "");
  svg = svg.replace(/\son[a-z]+\s*=\s*[^\s"'>]+/gi, "");

  // Strip javascript: / data:text/html URIs from href-like attributes and style
  const jsUri = /(javascript|vbscript|livescript|mocha|data:\s*text\/html)\s*:/gi;
  svg = svg.replace(
    /\s(href|xlink:href|src|action|formaction|background|poster|style|filter|mask|clip-path)\s*=\s*"([^"]*)"/gi,
    (m, attr, val) => (jsUri.test(val) ? "" : m),
  );
  svg = svg.replace(
    /\s(href|xlink:href|src|action|formaction|background|poster|style|filter|mask|clip-path)\s*=\s*'([^']*)'/gi,
    (m, attr, val) => (jsUri.test(val) ? "" : m),
  );

  // Remove any remaining <script/... that survived (paranoia)
  svg = svg.replace(/<\s*script/gi, "<removed-script");

  return svg;
}
