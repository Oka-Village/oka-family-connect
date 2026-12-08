import { NEWSLETTER_CONSENT_LABEL } from "@/lib/newsletter";
import { cn } from "@/lib/utils";

/** Onboarding-only Substack opt-in (default checked by the parent). */
export function NewsletterOptInCheckbox({
  checked,
  onCheckedChange,
  className,
  label = NEWSLETTER_CONSENT_LABEL,
  id = "newsletter-opt-in",
}: {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  className?: string;
  label?: string;
  id?: string;
}) {
  return (
    <label htmlFor={id} className={cn("flex cursor-pointer items-start gap-3 text-left", className)}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onCheckedChange(e.target.checked)}
        className="mt-1 size-5 shrink-0 accent-[var(--color-primary)]"
      />
      <span className="flex-1 text-sm leading-relaxed text-muted-foreground">{label}</span>
    </label>
  );
}
