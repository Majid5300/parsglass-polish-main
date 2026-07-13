import imageCompression from "browser-image-compression";

const DEFAULT_OPTS = {
  maxSizeMB: 0.4,
  maxWidthOrHeight: 1280,
  useWebWorker: true,
  initialQuality: 0.82,
  fileType: "image/jpeg" as const,
};

/** Compress a File to a JPEG dataURL using browser-image-compression. */
export async function compressFileToDataUrl(file: File): Promise<string> {
  try {
    const compressed = await imageCompression(file, DEFAULT_OPTS);
    return await imageCompression.getDataUrlFromFile(compressed);
  } catch {
    return await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = rej;
      r.readAsDataURL(file);
    });
  }
}

/** Compress an existing dataURL (e.g. cropped output) and return a new dataURL. */
export async function compressDataUrl(dataUrl: string, filename = "image.jpg"): Promise<string> {
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], filename, { type: blob.type || "image/jpeg" });
    return await compressFileToDataUrl(file);
  } catch {
    return dataUrl;
  }
}
