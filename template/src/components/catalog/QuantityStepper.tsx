import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Quantity control that respects both the product's minimum order (wholesale
 * pack sizes) and the available stock, so an invalid quantity can never be
 * assembled in the UI.
 */
export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 9999,
  size = "default",
  className,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  size?: "sm" | "default";
  className?: string;
}) {
  const clamp = (n: number) => Math.min(Math.max(n, min), Math.max(max, min));
  const btn = cn(
    "flex items-center justify-center text-muted-foreground transition-colors",
    "hover:bg-accent hover:text-accent-foreground disabled:opacity-40 disabled:hover:bg-transparent",
    size === "sm" ? "size-8" : "size-10",
  );

  return (
    <div
      className={cn(
        "inline-flex items-center overflow-hidden rounded-lg border border-input bg-card",
        className,
      )}
    >
      <button
        type="button"
        className={btn}
        onClick={() => onChange(clamp(value - 1))}
        disabled={value <= min}
        aria-label="Decrease quantity"
      >
        <Minus className="size-3.5" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value.replace(/\D/g, ""));
          if (Number.isFinite(n) && n > 0) onChange(clamp(n));
        }}
        className={cn(
          "num w-12 border-x border-input bg-transparent text-center text-sm font-medium outline-none",
          size === "sm" ? "h-8" : "h-10",
        )}
        aria-label="Quantity"
      />
      <button
        type="button"
        className={btn}
        onClick={() => onChange(clamp(value + 1))}
        disabled={value >= max}
        aria-label="Increase quantity"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}
