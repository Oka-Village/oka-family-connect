import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Coins } from "lucide-react";

import {
  GiftTwoMonthsBannerRow,
  GiftTwoMonthsCta,
  GiftTwoMonthsDialog,
} from "@/components/oka/gift-two-months";
import { useProfile } from "@/hooks/use-profile";

/** Exact wording used by both the desktop header pill and the mobile banner. */
export const PROFILE_COMPLETION_PROMPT = "Complete your profile and earn 3 credits";

/** What the 3 credits are for — shown near presence and completion prompts. */
export const CREDIT_VALUE_LINE = "1 credit = 1 night stay or 1 hour of service";

/**
 * Header slot: incomplete → profile prompt; 100% complete → Gift 2 months CTA.
 */
export function CreditPill() {
  const profile = useProfile();

  if (profile.data?.profile_completed === true) {
    return <GiftTwoMonthsCta />;
  }

  return (
    <Link
      to="/profile"
      aria-label={`${PROFILE_COMPLETION_PROMPT}. ${CREDIT_VALUE_LINE}`}
      title={CREDIT_VALUE_LINE}
      className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-secondary px-3 py-2 text-xs text-secondary-foreground hover:opacity-90"
    >
      <Coins className="size-3.5 text-primary" strokeWidth={1.5} />
      <span>{PROFILE_COMPLETION_PROMPT}</span>
    </Link>
  );
}

/**
 * Mobile companion under the header: same completion gate as CreditPill.
 * Incomplete → prompt strip; complete → gift banner row.
 */
export function ProfileCompletionBanner() {
  const profile = useProfile();
  const [dialogOpen, setDialogOpen] = useState(false);
  const completed = profile.data?.profile_completed === true;

  return (
    <div className="border-b border-border bg-secondary lg:hidden">
      <div className="flex items-center gap-3 px-6 py-3">
        {completed ? (
          <GiftTwoMonthsBannerRow onOpen={() => setDialogOpen(true)} />
        ) : (
          <Link
            to="/profile"
            title={CREDIT_VALUE_LINE}
            className="flex min-w-0 flex-1 items-center gap-2 text-xs text-secondary-foreground"
          >
            <Coins className="size-4 shrink-0 text-primary" strokeWidth={1.5} />
            <span className="flex-1">
              {PROFILE_COMPLETION_PROMPT}
              <span className="mt-0.5 block text-[11px] text-muted-foreground">{CREDIT_VALUE_LINE}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-primary" strokeWidth={1.5} />
          </Link>
        )}
      </div>
      {completed && <GiftTwoMonthsDialog open={dialogOpen} onOpenChange={setDialogOpen} />}
    </div>
  );
}
