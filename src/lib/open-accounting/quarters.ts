/**
 * Quarterly contributor payouts: members see monthly provisional progress,
 * but contribution statements lock at each calendar quarter end and pay on
 * the 20th of the following month. Referral earnings keep the monthly cycle.
 */
import { DRAFT_POLICY, monthId, parseMonthId } from "./allocate";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type QuarterInfo = {
  id: string; // e.g. "2026-Q1"
  year: number;
  quarter: 1 | 2 | 3 | 4;
  label: string; // "Q1 2026 (Jan – Mar)"
  months: [string, string, string];
  lockIso: string; // last day of the quarter
  lockLabel: string;
  payoutIso: string; // 20th of the month after the quarter
  payoutLabel: string;
};

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function quarterForMonth(id: string): QuarterInfo {
  const { year, month } = parseMonthId(id);
  const quarter = (Math.floor((month - 1) / 3) + 1) as 1 | 2 | 3 | 4;
  const first = (quarter - 1) * 3 + 1;
  const last = first + 2;
  const lockDay = lastDayOfMonth(year, last);
  const payoutMonth = last === 12 ? 1 : last + 1;
  const payoutYear = last === 12 ? year + 1 : year;
  const day = DRAFT_POLICY.payoutDay;
  return {
    id: `${year}-Q${quarter}`,
    year,
    quarter,
    label: `Q${quarter} ${year} (${SHORT[first - 1]} – ${SHORT[last - 1]})`,
    months: [monthId(year, first), monthId(year, first + 1), monthId(year, last)],
    lockIso: `${year}-${String(last).padStart(2, "0")}-${String(lockDay).padStart(2, "0")}`,
    lockLabel: `${MONTH_NAMES[last - 1]} ${lockDay}, ${year}`,
    payoutIso: `${payoutYear}-${String(payoutMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    payoutLabel: `${MONTH_NAMES[payoutMonth - 1]} ${day}, ${payoutYear}`,
  };
}

export function currentQuarter(now: Date = new Date()): QuarterInfo {
  return quarterForMonth(monthId(now.getUTCFullYear(), now.getUTCMonth() + 1));
}

/** Whole days left until the quarter locks at the end of its last day (UTC). */
export function daysUntilQuarterLock(quarter: QuarterInfo, now: Date = new Date()): number {
  const end = Date.parse(`${quarter.lockIso}T23:59:59.999Z`);
  return Math.max(0, Math.ceil((end - now.getTime()) / 86_400_000));
}

/** A quarter's statement is final only after its last day has passed. */
export function isQuarterLocked(quarter: QuarterInfo, now: Date = new Date()): boolean {
  return now.getTime() > Date.parse(`${quarter.lockIso}T23:59:59.999Z`);
}

export type QuarterMonthRow = { periodMonth: string; points: number; allocatedCents: number };

export type QuarterProgress = QuarterInfo & {
  points: number;
  allocatedCents: number;
  locked: boolean;
  monthsInData: QuarterMonthRow[];
};

/** Groups monthly progress rows by quarter, newest quarter first. */
export function groupByQuarter(rows: QuarterMonthRow[], now: Date = new Date()): QuarterProgress[] {
  const map = new Map<string, QuarterProgress>();
  for (const row of rows) {
    const info = quarterForMonth(row.periodMonth);
    const entry =
      map.get(info.id) ?? { ...info, points: 0, allocatedCents: 0, locked: isQuarterLocked(info, now), monthsInData: [] };
    entry.points += row.points;
    entry.allocatedCents += row.allocatedCents;
    entry.monthsInData.push(row);
    map.set(info.id, entry);
  }
  return [...map.values()]
    .map((q) => ({ ...q, monthsInData: [...q.monthsInData].sort((a, b) => a.periodMonth.localeCompare(b.periodMonth)) }))
    .sort((a, b) => b.id.localeCompare(a.id));
}
