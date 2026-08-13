import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { adminApi } from "@/lib/api/endpoints";
import { ApiError, assetUrl } from "@/lib/api/client";

/**
 * Multi-image picker. Uploads go through the API, which runs sharp to resize,
 * strip EXIF and re-encode to webp — the browser sends the original file.
 */
export function ImageUploader({
  images,
  onChange,
  max = 6,
}: {
  images: string[];
  onChange: (next: string[]) => void;
  max?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const upload = useMutation({
    mutationFn: (file: File) => adminApi.upload(file),
    onSuccess: (result) => onChange([...images, result.url]),
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Upload failed"),
  });

  async function handleFiles(files: FileList | null) {
    if (!files) return;
    const room = max - images.length;
    if (room <= 0) {
      toast.error(`You can attach at most ${max} images`);
      return;
    }
    for (const file of Array.from(files).slice(0, room)) {
      await upload.mutateAsync(file).catch(() => undefined);
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  /** Reorder by drag — the first image is the one used as the card thumbnail. */
  function drop(target: number) {
    if (dragIndex === null || dragIndex === target) return;
    const next = [...images];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(target, 0, moved);
    onChange(next);
    setDragIndex(null);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {images.map((url, i) => (
          <div
            key={`${url}-${i}`}
            draggable
            onDragStart={() => setDragIndex(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => drop(i)}
            className="group relative size-24 cursor-grab overflow-hidden rounded-lg border border-border bg-surface"
          >
            <img src={assetUrl(url)} alt="" className="size-full object-cover" />
            {i === 0 && (
              <span className="absolute inset-x-0 bottom-0 bg-foreground/70 py-0.5 text-center text-[10px] text-background">
                Main
              </span>
            )}
            <button
              type="button"
              onClick={() => onChange(images.filter((_, idx) => idx !== i))}
              className="absolute end-1 top-1 rounded bg-background/90 p-1 opacity-0 transition-opacity group-hover:opacity-100"
              aria-label="Remove image"
            >
              <X className="size-3" />
            </button>
          </div>
        ))}

        {images.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={upload.isPending}
            className="flex size-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-input text-muted-foreground transition-colors hover:border-ring hover:text-foreground disabled:opacity-50"
          >
            {upload.isPending ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <>
                <ImagePlus className="size-5" />
                <span className="text-[10px]">Add</span>
              </>
            )}
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      <p className="text-xs text-muted-foreground">
        Up to {max} images. Drag to reorder — the first is used as the thumbnail.
      </p>
      {images.length === 0 && (
        <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
          <ImagePlus /> Upload images
        </Button>
      )}
    </div>
  );
}
