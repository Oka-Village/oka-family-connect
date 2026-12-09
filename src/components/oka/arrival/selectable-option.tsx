import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Multi-select row used on arrival steps 2–3. */
export function SelectableCard({
  label,
  selected,
  onToggle,
}: {
  label: string;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-[15px] transition-colors",
        selected
          ? "border-sage-deep/50 bg-sage-light/60 text-sage-deep"
          : "border-border bg-card text-foreground hover:border-sage/40",
      )}
    >
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full border",
          selected ? "border-sage-deep bg-sage-deep text-cream" : "border-muted-foreground/40",
        )}
        aria-hidden
      >
        {selected ? <Check className="size-3" strokeWidth={2.5} /> : null}
      </span>
      <span className="leading-snug">{label}</span>
    </button>
  );
}

/** Compact pill used on arrival steps 4–5. */
export function SelectableChip({
  label,
  selected,
  onToggle,
}: {
  label: string;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition-colors",
        selected
          ? "border-sage-deep/50 bg-sage-light/60 text-sage-deep"
          : "border-border bg-card text-foreground hover:border-sage/40",
      )}
    >
      {selected ? <Check className="size-3.5 shrink-0" strokeWidth={2.5} aria-hidden /> : null}
      {label}
    </button>
  );
}
