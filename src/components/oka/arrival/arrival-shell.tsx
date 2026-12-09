import type { ReactNode } from "react";
import { Wordmark } from "@/components/oka/wordmark";
import { Button } from "@/components/ui/button";
import { ARRIVAL_STEP_COUNT } from "@/lib/arrival";
import { cn } from "@/lib/utils";

export function ArrivalShell({
  step,
  title,
  helper,
  children,
  footerNote,
  onBack,
  onSkip,
  onContinue,
  continueLabel = "Continue",
  busy = false,
}: {
  step: number;
  title: string;
  helper: string;
  children: ReactNode;
  footerNote?: string;
  onBack?: () => void;
  onSkip: () => void;
  onContinue: () => void;
  continueLabel?: string;
  busy?: boolean;
}) {
  const index = Math.min(Math.max(step, 0), ARRIVAL_STEP_COUNT - 1);
  return (
    <main className="flex min-h-screen flex-col bg-background">
      <header className="bg-sage text-cream">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 pb-10 pt-6 sm:px-8">
          <div className="flex items-start justify-between gap-4">
            <Wordmark className="h-7 brightness-0 invert" />
            <p className="font-number text-xs font-medium tracking-[0.14em] text-cream/80">
              STEP {index + 1} OF {ARRIVAL_STEP_COUNT}
            </p>
          </div>
          <div className="flex gap-1.5" aria-hidden>
            {Array.from({ length: ARRIVAL_STEP_COUNT }, (_, i) => (
              <span
                key={i}
                className={cn("h-1 flex-1 rounded-full", i <= index ? "bg-cream" : "bg-cream/30")}
              />
            ))}
          </div>
          <div className="space-y-2">
            <h1 className="font-serif text-3xl leading-tight text-cream sm:text-4xl">{title}</h1>
            <p className="max-w-xl text-[15px] leading-relaxed text-cream/85">{helper}</p>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8">
        <div className="flex-1">{children}</div>

        {footerNote ? (
          <p className="mt-8 text-center text-sm text-muted-foreground">{footerNote}</p>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-border/60 pt-6">
          {onBack ? (
            <Button type="button" variant="outline" className="rounded-full" onClick={onBack} disabled={busy}>
              Back
            </Button>
          ) : (
            <span className="flex-1" />
          )}
          <div className="ml-auto flex flex-wrap items-center gap-4">
            <button
              type="button"
              className="text-sm text-sage-deep underline underline-offset-4 disabled:opacity-50"
              onClick={onSkip}
              disabled={busy}
            >
              Skip this one
            </button>
            <Button
              type="button"
              className="rounded-full bg-sage-deep text-cream hover:bg-sage-deep/90"
              onClick={onContinue}
              disabled={busy}
            >
              {continueLabel}
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
