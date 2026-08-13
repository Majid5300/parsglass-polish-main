/**
 * Image pipeline for uploaded product photos.
 *
 * Uses `sharp`, which is a native module — see docker/Dockerfile.backend and
 * scripts/prepare-offline.mjs for how the Alpine/musl prebuilt binaries
 * (@img/sharp-linuxmusl-x64 + @img/sharp-libvips-linuxmusl-x64) are cached on
 * the internet-connected machine so the offline Docker build never downloads.
 */
import sharp from "sharp";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";

export const MAX_DIMENSION = 1600;
export const THUMB_DIMENSION = 400;

export type ProcessedImage = {
  fileName: string;
  storagePath: string;
  mime: string;
  size: number;
  width: number;
  height: number;
};

/** Content types we are willing to run through sharp. */
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);

export function isAllowedImageMime(mime: string): boolean {
  return ALLOWED_MIME.has(mime);
}

/**
 * Resize, strip metadata (EXIF can carry GPS coordinates), and re-encode to
 * webp. Also writes a `-thumb` derivative used by grids and admin tables.
 */
export async function processImage(
  buffer: Buffer,
  uploadsDir: string,
  originalName: string,
): Promise<ProcessedImage> {
  await fs.mkdir(uploadsDir, { recursive: true });

  const base = `${Date.now().toString(36)}-${crypto.randomBytes(6).toString("hex")}`;
  const safeStem = path
    .parse(originalName)
    .name.replace(/[^a-zA-Z0-9-_]/g, "")
    .slice(0, 40);
  const fileName = `${safeStem ? `${safeStem}-` : ""}${base}.webp`;
  const thumbName = `${safeStem ? `${safeStem}-` : ""}${base}-thumb.webp`;

  const pipeline = sharp(buffer, { failOn: "error" }).rotate();
  const metadata = await pipeline.metadata();

  const full = await pipeline
    .clone()
    .resize({
      width: MAX_DIMENSION,
      height: MAX_DIMENSION,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  const thumb = await sharp(buffer)
    .rotate()
    .resize({ width: THUMB_DIMENSION, height: THUMB_DIMENSION, fit: "cover" })
    .webp({ quality: 78 })
    .toBuffer();

  await fs.writeFile(path.join(uploadsDir, fileName), full.data);
  await fs.writeFile(path.join(uploadsDir, thumbName), thumb);

  return {
    fileName,
    storagePath: path.join(uploadsDir, fileName),
    mime: "image/webp",
    size: full.data.byteLength,
    width: full.info.width ?? metadata.width ?? 0,
    height: full.info.height ?? metadata.height ?? 0,
  };
}
