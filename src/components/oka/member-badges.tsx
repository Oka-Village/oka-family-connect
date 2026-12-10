import { useQuery } from "@tanstack/react-query";

import podIcon from "@/assets/badges/badge-pod-member-icon.svg";
import podPill from "@/assets/badges/badge-pod-member-pill.svg";
import lifetimeIcon from "@/assets/badges/badge-lifetime-member-icon.svg";
import lifetimePill from "@/assets/badges/badge-lifetime-member-pill.svg";
import vettedIcon from "@/assets/badges/badge-vetted-facilitator-icon.svg";
import vettedPill from "@/assets/badges/badge-vetted-facilitator-pill.svg";
import practice30Icon from "@/assets/badges/badge-practice-30-icon.svg";
import practice30Pill from "@/assets/badges/badge-practice-30-pill.svg";
import practice108Icon from "@/assets/badges/badge-practice-108-icon.svg";
import practice108Pill from "@/assets/badges/badge-practice-108-pill.svg";
import { supabase } from "@/integrations/supabase/client";
import {
  BADGE_FILTER_IDS,
  BADGE_LABEL,
  earnedBadgeIds,
  parseMemberBadgeSignals,
  parseMemberBadgeSignalsMap,
  strongestCrest,
  type MemberBadgeId,
  type MemberBadgeSignals,
} from "@/lib/member-badges";
import { cn } from "@/lib/utils";

const ICON: Record<MemberBadgeId, string> = {
  pod_member: podIcon,
  lifetime_member: lifetimeIcon,
  vetted_facilitator: vettedIcon,
  practice_30: practice30Icon,
  practice_108: practice108Icon,
};

const PILL: Record<MemberBadgeId, string> = {
  pod_member: podPill,
  lifetime_member: lifetimePill,
  vetted_facilitator: vettedPill,
  practice_30: practice30Pill,
  practice_108: practice108Pill,
};

export function useMemberBadges(memberId: string | null | undefined) {
  return useQuery({
    queryKey: ["member-badges", memberId],
    enabled: Boolean(memberId),
    queryFn: async (): Promise<MemberBadgeSignals | null> => {
      const { data, error } = await supabase.rpc("member_badges", { _member_id: memberId! });
      if (error) throw error;
      return parseMemberBadgeSignals(data);
    },
    staleTime: 60_000,
  });
}

/** Batch badge signals for list pages; chunks at 100 ids to match the RPC cap. */
export function useMemberBadgesMap(memberIds: string[]) {
  const sortedIds = [...new Set(memberIds.filter(Boolean))].sort();
  return useQuery({
    queryKey: ["member-badges-batch", sortedIds],
    enabled: sortedIds.length > 0,
    queryFn: async (): Promise<Record<string, MemberBadgeSignals>> => {
      const out: Record<string, MemberBadgeSignals> = {};
      for (let i = 0; i < sortedIds.length; i += 100) {
        const chunk = sortedIds.slice(i, i + 100);
        const { data, error } = await supabase.rpc("member_badges_batch", { _member_ids: chunk });
        if (error) throw error;
        Object.assign(out, parseMemberBadgeSignalsMap(data));
      }
      return out;
    },
    staleTime: 60_000,
  });
}

export function MemberBadgePills({ signals }: { signals: MemberBadgeSignals | null | undefined }) {
  if (!signals) return null;
  const ids = earnedBadgeIds(signals);
  if (!ids.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5" aria-label="Member badges">
      {ids.map((id) => (
        <img key={id} src={PILL[id]} alt={BADGE_LABEL[id]} className="h-8 w-auto" />
      ))}
    </div>
  );
}

export function MemberBadgeCrest({
  signals,
  className = "absolute -right-1 -bottom-1 size-[18px] rounded-full border-2 border-background",
}: {
  signals: MemberBadgeSignals | null | undefined;
  className?: string;
}) {
  if (!signals) return null;
  const id = strongestCrest(signals);
  if (!id) return null;
  return <img src={ICON[id]} alt="" aria-hidden className={className} />;
}

/** Shared All + badge filter chips for Admin Members and Directory. */
export function MemberBadgeFilterChips({
  value,
  onChange,
  className,
}: {
  value: MemberBadgeId | "";
  onChange: (next: MemberBadgeId | "") => void;
  className?: string;
}) {
  const chip = (active: boolean) =>
    cn(
      "rounded-full border px-4 py-1.5 text-sm transition-colors",
      active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-secondary",
    );
  return (
    <div className={cn("flex flex-wrap gap-2", className)} aria-label="Filter by badge">
      <button type="button" className={chip(!value)} onClick={() => onChange("")}>
        All badges
      </button>
      {BADGE_FILTER_IDS.map((id) => (
        <button key={id} type="button" className={chip(value === id)} onClick={() => onChange(value === id ? "" : id)}>
          {BADGE_LABEL[id]}
        </button>
      ))}
    </div>
  );
}
