import { supabase } from "@/integrations/supabase/client";
import { reconcileOpenAccounting, type StripeCheck } from "@/lib/stripe/reconcile.functions";
import type {
  AccountingData,
  CreditReasonRow,
  EarnerInput,
  LedgerRow,
  MonthInput,
  OwnershipRow,
  ParticipationHome,
  ParticipationSkill,
  TodaySlice,
} from "./views";

export type { AccountingData };

export type PodPaymentRow = {
  id: string;
  paidAt: string;
  amountCents: number;
  currency: string;
  paymentType: string;
  podName: string;
  firstName: string | null;
  fullName?: string | null;
  unmatched?: boolean;
};

export type PaidMemberName = { firstName: string };

type RawOwnershipRow = { group: string; unitsCount: number; percentage: number; isVerified: boolean };

type RawPayload = {
  months: MonthInput[];
  earners: EarnerInput[];
  ledger: LedgerRow[];
  ownership: RawOwnershipRow[];
  today: TodaySlice | null;
  openingCashCents?: number;
  homes?: ParticipationHome[];
  skills?: ParticipationSkill[];
  creditReasons?: CreditReasonRow[];
};

function relabelLedgerRow(row: LedgerRow): LedgerRow {
  if (row.type === "Membership receipt" || row.category === "pod" || row.category.startsWith("membership_") || row.category === "founding_lifetime") {
    return {
      ...row,
      type: row.category === "pod" ? "Pod Payment" : "Subscription Payment",
    };
  }
  return row;
}

function toOwnershipRow(row: RawOwnershipRow): OwnershipRow {
  return {
    name: row.group,
    share: `${Number(row.percentage)}%`,
    units: Number(row.unitsCount).toLocaleString("en-US"),
    status: row.isVerified ? "Verified" : "Draft",
  };
}

function withCashDefaults(month: MonthInput): MonthInput {
  return {
    ...month,
    monthlyCashCents: month.monthlyCashCents ?? 0,
    annualCashCents: month.annualCashCents ?? 0,
    lifetimeCashCents: month.lifetimeCashCents ?? 0,
    mrrCents: month.mrrCents ?? 0,
    expenses: month.expenses ?? {},
    budgets: month.budgets ?? {},
  };
}

async function earliestMonthId(): Promise<string> {
  const { data } = await supabase.from("profiles").select("created_at").order("created_at", { ascending: true }).limit(1).maybeSingle();
  const createdAt = data?.created_at ? new Date(data.created_at) : new Date();
  return `${createdAt.getUTCFullYear()}-${String(createdAt.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Brings recorded figures up to date: checks Stripe (throttled server-side)
 * and re-runs the database syncs. Runs in the background so the Books render
 * from the latest saved figures immediately; callers refetch afterwards. */
export async function refreshAccountingSources(): Promise<StripeCheck> {
  let stripeCheck: StripeCheck = { checkedAt: null, unmatched: 0, ok: false };
  try {
    stripeCheck = await reconcileOpenAccounting();
  } catch {
    // Show recorded figures if the Stripe check is unavailable.
  }
  await supabase.rpc("sync_open_accounting");
  // Shadow / cutover: refresh provisional v1 statements when the RPC exists.
  try {
    const { accountingMonthId } = await import("@/lib/open-accounting/event-points");
    const monthId = accountingMonthId(new Date().toISOString());
    await supabase.rpc("upsert_provisional_event_points_statement", {
      _period_month: monthId,
    });
  } catch {
    // Tables/RPCs may not be applied yet on older environments.
  }
  return stripeCheck;
}

/** Reads every real number the Open Accounting Books tab needs from the
 * saved figures. Cash figures come from payments.amount_cents. */
export async function fetchAccountingData(): Promise<AccountingData> {
  const startMonth = await earliestMonthId();
  const { data, error } = await supabase.rpc("open_accounting_raw", { p_start_month: startMonth });
  if (error) throw error;
  const raw = (data ?? {
    months: [],
    earners: [],
    ledger: [],
    ownership: [],
    today: null,
    openingCashCents: 0,
    homes: [],
    skills: [],
    creditReasons: [],
  }) as RawPayload;

  const months = (raw.months ?? []).map(withCashDefaults);
  if (raw.today && months.length > 0) {
    months[months.length - 1] = { ...months[months.length - 1]!, today: raw.today };
  }

  const paidNames = await fetchPaidMemberNames();

  return {
    months,
    earners: raw.earners ?? [],
    ledger: (raw.ledger ?? []).map(relabelLedgerRow),
    ownership: (raw.ownership ?? []).map(toOwnershipRow),
    openingCashCents: Number(raw.openingCashCents ?? 0),
    homes: raw.homes ?? [],
    skills: raw.skills ?? [],
    creditReasons: raw.creditReasons ?? [],
    paidMemberNames: paidNames,
  };
}

async function fetchPaidMemberNames(): Promise<PaidMemberName[]> {
  try {
    const { data, error } = await supabase.rpc("open_accounting_paid_member_names");
    if (error) return [];
    return ((data ?? []) as PaidMemberName[]).filter((row) => Boolean(row.firstName?.trim()));
  } catch {
    return [];
  }
}

/** Paid Pod Payment rows for the Open Accounting Pod tab (first names only). */
export async function fetchPodPaymentRows(): Promise<PodPaymentRow[]> {
  try {
    const { data, error } = await supabase.rpc("open_accounting_pod_payments");
    // Soft-fail when the companion RPC is not applied yet; Pod tab falls back to ledger rows.
    if (error) return [];
    return ((data ?? []) as PodPaymentRow[]).map((row) => ({
      id: String(row.id),
      paidAt: String(row.paidAt ?? ""),
      amountCents: Number(row.amountCents ?? 0),
      currency: String(row.currency || "usd"),
      paymentType: String(row.paymentType || "Pod Payment"),
      podName: String(row.podName || "Pod"),
      firstName: row.firstName?.trim() || null,
      fullName: row.fullName?.trim() || null,
    }));
  } catch {
    return [];
  }
}

export function historyYears(months: MonthInput[]): number[] {
  const years = new Set(months.map((month) => Number(month.id.slice(0, 4))));
  return [...years].sort((a, b) => a - b);
}
