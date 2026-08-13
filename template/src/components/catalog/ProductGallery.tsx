import { useState } from "react";
import { assetUrl } from "@/lib/api/client";
import { cn } from "@/lib/utils";

/** Main image with a thumbnail strip. Falls back gracefully to a single image. */
export function ProductGallery({ images, alt }: { images: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  const list = images.length > 0 ? images : [""];
  const current = list[Math.min(active, list.length - 1)];

  return (
    <div className="space-y-3">
      <div className="aspect-square overflow-hidden rounded-xl border border-border bg-surface">
        {current ? (
          <img src={assetUrl(current)} alt={alt} className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
            No image
          </div>
        )}
      </div>

      {list.length > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {list.map((img, i) => (
            <button
              key={`${img}-${i}`}
              type="button"
              onClick={() => setActive(i)}
              className={cn(
                "size-16 shrink-0 overflow-hidden rounded-lg border-2 bg-surface transition-colors",
                i === active ? "border-primary" : "border-border hover:border-input",
              )}
              aria-label={`View image ${i + 1}`}
              aria-current={i === active}
            >
              <img src={assetUrl(img)} alt="" className="size-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
