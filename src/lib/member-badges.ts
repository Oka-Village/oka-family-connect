/** Browser-safe member trust + practice badge helpers. Eligibility data comes from member_badges RPC. */

export type PracticeTier = 0 | 10 | 30 | 108;

/** Public pill / crest ids. Practice 10 is personal progress only (no public pill). */
export type MemberBadgeId =
  | "pod_member"
  | "lifetime_member"
  | "vetted_facilitator"
  | "practice_30"
  | "practice_108";

export type MemberBadgeSignals = {
  pod_member: boolean;
  lifetime_member: boolean;
  vetted_facilitator: boolean;
  practice_count: number;
};

/** Avatar crest priority: Vetted → Pod → Lifetime → Practice 30+/108. */
const CREST_PRIORITY: MemberBadgeId[] = [
  "vetted_facilitator",
  "pod_member",
  "lifetime_member",
  "practice_108",
  "practice_30",
];

const PILL_ORDER: MemberBadgeId[] = [
  "vetted_facilitator",
  "pod_member",
  "lifetime_member",
  "practice_30",
  "practice_108",
];

export function practiceTier(count: number): PracticeTier {
  if (count >= 108) return 108;
  if (count >= 30) return 30;
  if (count >= 10) return 10;
  return 0;
}

export function earnedBadgeIds(signals: MemberBadgeSignals): MemberBadgeId[] {
  const tier = practiceTier(signals.practice_count);
  const ids: MemberBadgeId[] = [];
  if (signals.vetted_facilitator) ids.push("vetted_facilitator");
  if (signals.pod_member) ids.push("pod_member");
  if (signals.lifetime_member) ids.push("lifetime_member");
  if (tier === 108) ids.push("practice_108");
  else if (tier >= 30) ids.push("practice_30");
  return ids.sort((a, b) => PILL_ORDER.indexOf(a) - PILL_ORDER.indexOf(b));
}

export function strongestCrest(signals: MemberBadgeSignals): MemberBadgeId | null {
  const earned = new Set(earnedBadgeIds(signals));
  return CREST_PRIORITY.find((id) => earned.has(id)) ?? null;
}

/** Sort key matching CREST_PRIORITY: 0 = strongest (vetted), 5 = no public badge. Keep in sync with list_directory_members SQL. */
export function crestRank(signals: MemberBadgeSignals | null | undefined): number {
  if (!signals) return CREST_PRIORITY.length;
  const crest = strongestCrest(signals);
  if (!crest) return CREST_PRIORITY.length;
  return CREST_PRIORITY.indexOf(crest);
}

/** Whether the member earned this public badge (same rules as earnedBadgeIds). */
export function memberHasBadge(signals: MemberBadgeSignals | null | undefined, badgeId: MemberBadgeId): boolean {
  if (!signals) return false;
  return earnedBadgeIds(signals).includes(badgeId);
}

/** Filter-chip order for Admin and Directory lists. */
export const BADGE_FILTER_IDS: MemberBadgeId[] = [
  "vetted_facilitator",
  "pod_member",
  "lifetime_member",
  "practice_30",
  "practice_108",
];

export function parseMemberBadgeSignals(value: unknown): MemberBadgeSignals | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const practice = row["practice_count"];
  if (
    typeof row["pod_member"] !== "boolean" ||
    typeof row["lifetime_member"] !== "boolean" ||
    typeof row["vetted_facilitator"] !== "boolean" ||
    typeof practice !== "number" ||
    !Number.isFinite(practice)
  ) {
    return null;
  }
  return {
    pod_member: row["pod_member"],
    lifetime_member: row["lifetime_member"],
    vetted_facilitator: row["vetted_facilitator"],
    practice_count: Math.max(0, Math.floor(practice)),
  };
}

/** Parse member_badges_batch JSON object keyed by member id. */
export function parseMemberBadgeSignalsMap(value: unknown): Record<string, MemberBadgeSignals> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, MemberBadgeSignals> = {};
  for (const [id, row] of Object.entries(value as Record<string, unknown>)) {
    const parsed = parseMemberBadgeSignals(row);
    if (parsed) out[id] = parsed;
  }
  return out;
}

export const BADGE_LABEL: Record<MemberBadgeId, string> = {
  pod_member: "Pod member",
  lifetime_member: "Lifetime member",
  vetted_facilitator: "Vetted facilitator",
  practice_30: "Steady practice",
  practice_108: "Full moon",
};
