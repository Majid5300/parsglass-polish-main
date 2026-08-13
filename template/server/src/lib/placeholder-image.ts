/**
 * Locally generated placeholder product art.
 *
 * The brief asked for "images via a placeholder service", but the production
 * target is a VPS with no internet at all — every remote placeholder URL would
 * render as a broken image there. These SVGs are written into the uploads
 * volume at seed time instead, so the demo catalog looks populated with zero
 * external requests, in dev and on the air-gapped server alike.
 */
import fs from "fs/promises";
import path from "path";

/** Deterministic hash so the same product always gets the same artwork. */
function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

/**
 * Flat, restrained artwork: a tinted ground, one soft blob, a thin frame and
 * the product initials. Matches the storefront's minimal look rather than
 * shouting "placeholder".
 */
export function productPlaceholderSvg(name: string, hue: number, variantIndex = 0): string {
  const h = hash(`${name}:${variantIndex}`);
  const hueShift = (h % 24) - 12;
  const finalHue = (hue + hueShift + 360) % 360;
  const blobX = 30 + (h % 40);
  const blobY = 28 + ((h >> 5) % 44);
  const blobR = 26 + ((h >> 9) % 16);
  const rotate = (h >> 13) % 90;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="800" height="800" role="img" aria-label="${escapeXml(name)}">
  <rect width="100" height="100" fill="hsl(${finalHue} 40% 96%)"/>
  <circle cx="${blobX}" cy="${blobY}" r="${blobR}" fill="hsl(${finalHue} 55% 88%)"/>
  <g transform="rotate(${rotate} 68 70)">
    <rect x="56" y="58" width="24" height="24" rx="7" fill="hsl(${finalHue} 45% 80%)" opacity="0.75"/>
  </g>
  <rect x="4" y="4" width="92" height="92" rx="10" fill="none" stroke="hsl(${finalHue} 30% 74%)" stroke-width="0.8"/>
  <text x="50" y="50" text-anchor="middle" dominant-baseline="central"
        font-family="system-ui, sans-serif" font-size="22" font-weight="600"
        fill="hsl(${finalHue} 45% 34%)">${escapeXml(initials(name))}</text>
</svg>`;
}

/** Wider banner art for category tiles and the home hero. */
export function bannerPlaceholderSvg(label: string, hue: number): string {
  const h = hash(label);
  const alt = (hue + 40) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="1280" height="720" role="img" aria-label="${escapeXml(label)}">
  <rect width="320" height="180" fill="hsl(${hue} 38% 95%)"/>
  <circle cx="${40 + (h % 60)}" cy="140" r="70" fill="hsl(${hue} 50% 89%)"/>
  <circle cx="${240 + (h % 40)}" cy="40" r="52" fill="hsl(${alt} 48% 90%)"/>
  <rect x="6" y="6" width="308" height="168" rx="12" fill="none" stroke="hsl(${hue} 28% 76%)" stroke-width="1"/>
</svg>`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Writes `svg` into the uploads directory and returns the public URL path.
 * Idempotent: an existing file with the same name is left alone, so re-running
 * the seed does not churn the uploads volume.
 */
export async function writePlaceholder(
  uploadsDir: string,
  fileName: string,
  svg: string,
): Promise<string> {
  await fs.mkdir(uploadsDir, { recursive: true });
  const target = path.join(uploadsDir, fileName);
  try {
    await fs.access(target);
  } catch {
    await fs.writeFile(target, svg, "utf8");
  }
  return `/uploads/${fileName}`;
}
