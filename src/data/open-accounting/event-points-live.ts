import { supabase } from "@/integrations/supabase/client";
import {
  accountingMonthId,
  type EventPointTotals,
  type FacilitatorAllocation,
  type MonthStatement,
} from "@/lib/open-accounting/event-points";

export type FacilitatorMonthStatementView = {
  statementId: string;
  periodMonth: string;
  status: "provisional" | "finalized";
  rulesVersion: string;
  eligibleRevenueCents: number;
  facilitatorPoolCents: number;
  totalEventPoints: number;
  eligibleEventCount: number;
  undistributedCents: number;
  updatedAt: string;
  points: number;
  shareOfPoints: number | null;
  allocatedCents: number;
};

export type LiveStatementLine = {
  facilitatorId: string;
  displayName: string;
  points: number;
  shareOfPoints: number | null;
  allocatedCents: number;
};

export type LiveActionAggregate = {
  actionType: string;
  count: number;
  points: number;
};

export type LiveMonthEvent = {
  eventId: string;
  title: string;
  hostId: string;
  hostName: string;
  endsAt: string;
  status: string;
  totals: EventPointTotals;
};

export type OpenAccountingEventPointsMonth = {
  statement: {
    id: string;
    periodMonth: string;
    status: "provisional" | "finalized";
    rulesVersion: string;
    eligibleRevenueCents: number;
    facilitatorPoolCents: number;
    totalEventPoints: number;
    eligibleEventCount: number;
    undistributedCents: number;
    updatedAt: string;
    finalizedAt: string | null;
  };
  lines: LiveStatementLine[];
  actionAggregates: LiveActionAggregate[];
  events: LiveMonthEvent[];
};

export type EventPointsBreakdown = {
  eventId: string;
  byAction: Record<string, { count: number; points: number }>;
  totalPoints: number;
  attendees: number;
  completions: number;
  ratings: number;
  sharers: number;
  rsvps: number;
  writtenReviews: number;
};

type StatementEmbed = {
  id: string;
  period_month: string;
  status: string;
  rules_version: string;
  eligible_revenue_cents: number;
  facilitator_pool_cents: number;
  total_event_points: number;
  eligible_event_count: number;
  undistributed_cents: number;
  updated_at: string;
};

type LineWithStatement = {
  id: string;
  points: number;
  share_of_points: number | null;
  allocated_cents: number;
  facilitator_id: string;
  statement_id: string;
  statement: StatementEmbed | StatementEmbed[] | null;
};

function asStatus(value: string): "provisional" | "finalized" {
  return value === "finalized" ? "finalized" : "provisional";
}

function unwrapStatement(value: StatementEmbed | StatementEmbed[] | null): StatementEmbed | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export function isMissingRelation(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const message = (error.message ?? "").toLowerCase();
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    error.code === "PGRST202" ||
    message.includes("does not exist") ||
    message.includes("could not find the table") ||
    message.includes("could not find the function") ||
    message.includes("schema cache")
  );
}

export type EventPointsMonthLoad =
  | { status: "ok"; data: OpenAccountingEventPointsMonth }
  | { status: "empty"; monthId: string }
  | { status: "missing_schema"; message: string }
  | { status: "error"; message: string };

const MISSING_SCHEMA_HINT =
  "Event Points tables are not on this database yet. Apply drizzle/migrations/0050_event_points_v1.sql (or the matching supabase migration), then refresh.";

function lastTwelveMonthIds(now = new Date()): Set<string> {
  const ids = new Set<string>();
  const cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  for (let i = 0; i < 12; i += 1) {
    const year = cursor.getUTCFullYear();
    const month = String(cursor.getUTCMonth() + 1).padStart(2, "0");
    ids.add(`${year}-${month}`);
    cursor.setUTCMonth(cursor.getUTCMonth() - 1);
  }
  return ids;
}

export function bangkokMonthId(iso: string): string {
  try {
    return accountingMonthId(iso);
  } catch {
    return "";
  }
}

/** Recent Asia/Bangkok calendar months newest-first. */
export function recentBangkokMonthIds(count = 6): string[] {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
  });
  const parts = formatter.formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  if (!year || !month) return [];
  const ids: string[] = [];
  let y = year;
  let m = month;
  for (let i = 0; i < count; i += 1) {
    ids.push(`${y}-${String(m).padStart(2, "0")}`);
    m -= 1;
    if (m < 1) {
      m = 12;
      y -= 1;
    }
  }
  return ids;
}

/** Caller's facilitator statement lines with parent month totals (last 12 months). */
export async function fetchFacilitatorMonthStatements(userId: string): Promise<FacilitatorMonthStatementView[]> {
  try {
    const { data, error } = await supabase
      .from("facilitator_statement_lines")
      .select(
        `
        id,
        points,
        share_of_points,
        allocated_cents,
        facilitator_id,
        statement_id,
        statement:facilitator_monthly_statements!facilitator_statement_lines_statement_id_fkey (
          id,
          period_month,
          status,
          rules_version,
          eligible_revenue_cents,
          facilitator_pool_cents,
          total_event_points,
          eligible_event_count,
          undistributed_cents,
          updated_at
        )
      `,
      )
      .eq("facilitator_id", userId);

    if (error) {
      if (isMissingRelation(error)) return [];
      console.warn("fetchFacilitatorMonthStatements", error.message);
      return [];
    }

    const recent = lastTwelveMonthIds();
    const rows: FacilitatorMonthStatementView[] = [];
    for (const raw of (data ?? []) as LineWithStatement[]) {
      const statement = unwrapStatement(raw.statement);
      if (!statement) continue;
      if (!recent.has(statement.period_month)) continue;
      rows.push({
        statementId: statement.id,
        periodMonth: statement.period_month,
        status: asStatus(statement.status),
        rulesVersion: statement.rules_version,
        eligibleRevenueCents: Number(statement.eligible_revenue_cents ?? 0),
        facilitatorPoolCents: Number(statement.facilitator_pool_cents ?? 0),
        totalEventPoints: Number(statement.total_event_points ?? 0),
        eligibleEventCount: Number(statement.eligible_event_count ?? 0),
        undistributedCents: Number(statement.undistributed_cents ?? 0),
        updatedAt: statement.updated_at,
        points: Number(raw.points ?? 0),
        shareOfPoints: raw.share_of_points === null ? null : Number(raw.share_of_points),
        allocatedCents: Number(raw.allocated_cents ?? 0),
      });
    }

    return rows.sort((a, b) => b.periodMonth.localeCompare(a.periodMonth));
  } catch (error) {
    console.warn("fetchFacilitatorMonthStatements", error);
    return [];
  }
}

/** Staff Open Accounting month: statement + lines + action aggregates + per-event totals. */
export async function fetchOpenAccountingEventPointsMonth(
  monthId: string,
): Promise<EventPointsMonthLoad> {
  try {
    const { data: statement, error: statementError } = await supabase
      .from("facilitator_monthly_statements")
      .select(
        "id,period_month,status,rules_version,eligible_revenue_cents,facilitator_pool_cents,total_event_points,eligible_event_count,undistributed_cents,updated_at,finalized_at",
      )
      .eq("period_month", monthId)
      .maybeSingle();

    if (statementError) {
      if (isMissingRelation(statementError)) {
        return { status: "missing_schema", message: MISSING_SCHEMA_HINT };
      }
      return { status: "error", message: statementError.message };
    }
    if (!statement) return { status: "empty", monthId };

    const { data: lineRows, error: linesError } = await supabase
      .from("facilitator_statement_lines")
      .select(
        `
        facilitator_id,
        points,
        share_of_points,
        allocated_cents,
        profile:profiles!facilitator_statement_lines_facilitator_id_fkey (display_name)
      `,
      )
      .eq("statement_id", statement.id);

    if (linesError) {
      if (isMissingRelation(linesError)) {
        return { status: "missing_schema", message: MISSING_SCHEMA_HINT };
      }
      return { status: "error", message: linesError.message };
    }

    const lines: LiveStatementLine[] = (lineRows ?? []).map((row) => {
      const profile = row.profile as { display_name: string | null } | { display_name: string | null }[] | null;
      const name = Array.isArray(profile) ? profile[0]?.display_name : profile?.display_name;
      return {
        facilitatorId: row.facilitator_id,
        displayName: name?.trim() || "Facilitator",
        points: Number(row.points ?? 0),
        shareOfPoints: row.share_of_points === null ? null : Number(row.share_of_points),
        allocatedCents: Number(row.allocated_cents ?? 0),
      };
    });
    lines.sort((a, b) => b.points - a.points || a.displayName.localeCompare(b.displayName));

    const monthEvents = await fetchMonthEligibleEvents(monthId);
    const actionAggregates = aggregateActionsFromEvents(monthEvents);

    return {
      status: "ok",
      data: {
        statement: {
          id: statement.id,
          periodMonth: statement.period_month,
          status: asStatus(statement.status),
          rulesVersion: statement.rules_version,
          eligibleRevenueCents: Number(statement.eligible_revenue_cents ?? 0),
          facilitatorPoolCents: Number(statement.facilitator_pool_cents ?? 0),
          totalEventPoints: Number(statement.total_event_points ?? 0),
          eligibleEventCount: Number(statement.eligible_event_count ?? 0),
          undistributedCents: Number(statement.undistributed_cents ?? 0),
          updatedAt: statement.updated_at,
          finalizedAt: statement.finalized_at,
        },
        lines,
        actionAggregates,
        events: monthEvents,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load event points.";
    if (isMissingRelation({ message })) {
      return { status: "missing_schema", message: MISSING_SCHEMA_HINT };
    }
    return { status: "error", message };
  }
}

/** Classify staff refresh/finalize RPC failures for the UI. */
export function classifyEventPointsRpcError(message: string): { kind: "missing_schema" | "error"; message: string } {
  if (isMissingRelation({ message })) {
    return { kind: "missing_schema", message: MISSING_SCHEMA_HINT };
  }
  return { kind: "error", message };
}

async function fetchMonthEligibleEvents(monthId: string): Promise<LiveMonthEvent[]> {
  const { data: events, error: eventsError } = await supabase
    .from("events")
    .select(
      `
      id,
      title,
      host_id,
      ends_at,
      starts_at,
      status,
      host:profiles!events_host_id_fkey (display_name)
    `,
    )
    .in("status", ["published", "completed"]);
  if (eventsError || !events?.length) return [];

  const inMonth = events.filter((event) => {
    const ends = event.ends_at ?? event.starts_at;
    if (!ends) return false;
    return bangkokMonthId(ends) === monthId;
  });
  if (inMonth.length === 0) return [];

  const eventIds = inMonth.map((event) => event.id);
  const { data: actions, error: actionsError } = await supabase
    .from("event_point_actions")
    .select("event_id,action_type,points,user_id")
    .in("event_id", eventIds);
  if (actionsError && !isMissingRelation(actionsError)) {
    console.warn("fetchMonthEligibleEvents actions", actionsError.message);
  }

  const actionsByEvent = new Map<string, { action_type: string; points: number; user_id: string }[]>();
  for (const row of actions ?? []) {
    const list = actionsByEvent.get(row.event_id) ?? [];
    list.push(row);
    actionsByEvent.set(row.event_id, list);
  }

  const rows: LiveMonthEvent[] = inMonth.map((event) => {
    const hostProfile = event.host as { display_name: string | null } | { display_name: string | null }[] | null;
    const hostName = Array.isArray(hostProfile)
      ? hostProfile[0]?.display_name
      : hostProfile?.display_name;
    const endsAt = event.ends_at ?? event.starts_at ?? new Date().toISOString();
    const breakdown = summarizeActions(event.id, actionsByEvent.get(event.id) ?? []);
    const totals: EventPointTotals = {
      eventId: event.id,
      title: event.title,
      monthId,
      hostId: event.host_id ?? "",
      eligible: true,
      uniqueRsvps: breakdown.rsvps,
      verifiedAttendees: breakdown.attendees,
      completions: breakdown.completions,
      ratingCount: breakdown.ratings,
      averageRating: null,
      writtenReviewCount: breakdown.writtenReviews,
      uniqueSharers: breakdown.sharers,
      pointsByAction: {
        rsvp: breakdown.byAction["rsvp"]?.points ?? 0,
        attend: breakdown.byAction["attend"]?.points ?? 0,
        complete: breakdown.byAction["complete"]?.points ?? 0,
        rating: breakdown.byAction["rating"]?.points ?? 0,
        writtenReview: breakdown.byAction["written_review"]?.points ?? 0,
        share: breakdown.byAction["share"]?.points ?? 0,
      },
      totalEventPoints: breakdown.totalPoints,
      memberScores: [],
    };
    return {
      eventId: event.id,
      title: event.title,
      hostId: event.host_id ?? "",
      hostName: hostName?.trim() || "Facilitator",
      endsAt,
      status: event.status,
      totals,
    };
  });

  return rows.sort((a, b) => b.totals.totalEventPoints - a.totals.totalEventPoints || a.title.localeCompare(b.title));
}

function summarizeActions(
  eventId: string,
  rows: { action_type: string; points: number; user_id: string }[],
): EventPointsBreakdown {
  const byAction: EventPointsBreakdown["byAction"] = {};
  let totalPoints = 0;
  const attendUsers = new Set<string>();
  const completeUsers = new Set<string>();
  const ratingUsers = new Set<string>();
  const shareUsers = new Set<string>();
  const rsvpUsers = new Set<string>();
  const reviewUsers = new Set<string>();

  for (const row of rows) {
    const bucket = byAction[row.action_type] ?? { count: 0, points: 0 };
    bucket.count += 1;
    bucket.points += Number(row.points ?? 0);
    byAction[row.action_type] = bucket;
    totalPoints += Number(row.points ?? 0);
    if (row.action_type === "rsvp") rsvpUsers.add(row.user_id);
    if (row.action_type === "attend") attendUsers.add(row.user_id);
    if (row.action_type === "complete") completeUsers.add(row.user_id);
    if (row.action_type === "rating") ratingUsers.add(row.user_id);
    if (row.action_type === "share") shareUsers.add(row.user_id);
    if (row.action_type === "written_review") reviewUsers.add(row.user_id);
  }

  return {
    eventId,
    byAction,
    totalPoints,
    attendees: attendUsers.size,
    completions: completeUsers.size,
    ratings: ratingUsers.size,
    sharers: shareUsers.size,
    rsvps: rsvpUsers.size,
    writtenReviews: reviewUsers.size,
  };
}

function aggregateActionsFromEvents(events: LiveMonthEvent[]): LiveActionAggregate[] {
  const byType = new Map<string, LiveActionAggregate>();
  for (const event of events) {
    for (const [actionType, bucket] of Object.entries(event.totals.pointsByAction)) {
      const key = actionType === "writtenReview" ? "written_review" : actionType;
      const countKey =
        actionType === "rsvp"
          ? event.totals.uniqueRsvps
          : actionType === "attend"
            ? event.totals.verifiedAttendees
            : actionType === "complete"
              ? event.totals.completions
              : actionType === "rating"
                ? event.totals.ratingCount
                : actionType === "writtenReview"
                  ? event.totals.writtenReviewCount
                  : event.totals.uniqueSharers;
      const current = byType.get(key) ?? { actionType: key, count: 0, points: 0 };
      current.count += countKey;
      current.points += bucket;
      byType.set(key, current);
    }
  }
  return [...byType.values()].sort((a, b) => a.actionType.localeCompare(b.actionType));
}

/** Host view: action_type counts/points for one event. */
export async function fetchEventPointsBreakdown(eventId: string): Promise<EventPointsBreakdown | null> {
  try {
    const { data, error } = await supabase
      .from("event_point_actions")
      .select("action_type,points,user_id")
      .eq("event_id", eventId);
    if (error) {
      if (isMissingRelation(error)) return null;
      console.warn("fetchEventPointsBreakdown", error.message);
      return null;
    }
    return summarizeActions(eventId, data ?? []);
  } catch (error) {
    console.warn("fetchEventPointsBreakdown", error);
    return null;
  }
}

/** Map a live staff month payload into MonthStatement including real events. */
export function liveMonthToStatement(live: OpenAccountingEventPointsMonth): MonthStatement {
  const topPoints = live.lines[0]?.points ?? 0;
  const leaderFacilitatorIds = live.lines
    .filter((line) => line.points === topPoints && topPoints > 0)
    .map((line) => line.facilitatorId);
  const allocations: FacilitatorAllocation[] = live.lines.map((line) => ({
    facilitatorId: line.facilitatorId,
    points: line.points,
    shareOfPoints: line.shareOfPoints ?? 0,
    allocatedCents: line.allocatedCents,
  }));

  return {
    monthId: live.statement.periodMonth,
    rulesVersion: live.statement.rulesVersion,
    status: live.statement.status,
    updatedAt: live.statement.updatedAt,
    eligibleRevenueCents: live.statement.eligibleRevenueCents,
    facilitatorPoolCents: live.statement.facilitatorPoolCents,
    totalEventPoints: live.statement.totalEventPoints,
    undistributedCents: live.statement.undistributedCents,
    eligibleEventCount: live.statement.eligibleEventCount,
    leaderFacilitatorIds,
    allocations,
    events: live.events.map((event) => event.totals),
  };
}

export function liveFacilitatorName(
  live: OpenAccountingEventPointsMonth | null,
  facilitatorId: string,
): string {
  const fromLine = live?.lines.find((line) => line.facilitatorId === facilitatorId)?.displayName;
  if (fromLine) return fromLine;
  const fromEvent = live?.events.find((event) => event.hostId === facilitatorId)?.hostName;
  return fromEvent ?? facilitatorId;
}
