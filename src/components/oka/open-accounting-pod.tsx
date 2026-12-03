import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AccountingPinnedRange } from "@/components/oka/accounting-pinned-range";

import { fetchAccountingData, fetchPodPaymentRows, historyYears, refreshAccountingSources, type PodPaymentRow } from "@/data/open-accounting/live-ledger";
import { buildAccounting } from "@/data/open-accounting/views";
import { type RangeKind } from "@/lib/open-accounting/allocate";
import { formatIsoDate, formatUsd } from "@/lib/open-accounting/format";
import { cn } from "@/lib/utils";
import { getUnmatchedStripePayments } from "@/lib/stripe/reconcile.functions";
import { useServerFn } from "@tanstack/react-start";

export function OpenAccountingPod() {
  const data = useQuery({ queryKey: ["open-accounting", "data"], queryFn: fetchAccountingData, staleTime: 60_000 });
  const pods = useQuery({ queryKey: ["open-accounting", "pod-payments"], queryFn: fetchPodPaymentRows, staleTime: 60_000 });
  const loadUnmatched = useServerFn(getUnmatchedStripePayments);
  const unmatched = useQuery({ queryKey: ["open-accounting", "unmatched-stripe"], queryFn: () => loadUnmatched(), staleTime: 60_000 });
  const queryClient = useQueryClient();
  const refresh = useQuery({ queryKey: ["open-accounting", "refresh"], queryFn: refreshAccountingSources, staleTime: 5 * 60_000, retry: false });
  useEffect(() => {
    if (refresh.dataUpdatedAt) {
      void queryClient.invalidateQueries({ queryKey: ["open-accounting", "data"] });
      void queryClient.invalidateQueries({ queryKey: ["open-accounting", "pod-payments"] });
      void queryClient.invalidateQueries({ queryKey: ["open-accounting", "unmatched-stripe"] });
    }
  }, [refresh.dataUpdatedAt, queryClient]);

  const [kind, setKind] = useState<RangeKind>("quarter");
  const [year, setYear] = useState<number | undefined>(undefined);
  const years = useMemo(() => (data.data ? historyYears(data.data.months) : []), [data.data]);
  const view = useMemo(() => {
    if (!data.data) return null;
    const selectedYear = kind === "history" ? year ?? years[years.length - 1] : undefined;
    return buildAccounting(kind, selectedYear, data.data);
  }, [data.data, kind, year, years]);

  const rows = useMemo(() => {
    if (!view) return [];
    const fromRpc = pods.data ?? [];
    const source =
      fromRpc.length > 0
        ? fromRpc
        : view.ledger
            .filter((row) => row.type === "Pod Payment" || row.category === "pod")
            .map((row): PodPaymentRow => ({
              id: row.id,
              paidAt: row.date,
              amountCents: row.grossCents,
              currency: "usd",
              paymentType: "Pod Payment",
              podName: "Pod",
              firstName: null,
            }));
    const unmatchedRows: PodPaymentRow[] = (unmatched.data ?? [])
      .filter((p) => p.purpose === "pod" && p.status === "paid")
      .map((p) => ({
        id: `unmatched-${p.paymentIntentId}`,
        paidAt: p.createdAt,
        amountCents: p.amountCents,
        currency: "usd",
        paymentType: "Pod Payment",
        podName: p.description || "Pod",
        firstName: null,
        fullName: "Unmatched",
        unmatched: true,
      }));
    return [...source, ...unmatchedRows].sort((a, b) => b.paidAt.localeCompare(a.paidAt)).filter((row) => {
      const day = row.paidAt.slice(0, 10);
      return day >= view.range.start && day <= view.range.end;
    });
  }, [pods.data, unmatched.data, view]);

  const totalCents = rows.reduce((sum, row) => sum + row.amountCents, 0);
  const unmatchedCents = rows.filter((row) => row.unmatched).reduce((sum, row) => sum + row.amountCents, 0);

  if (data.isLoading || !view) {
    return <p className="text-muted-foreground">Loading Pod payments…</p>;
  }
  if (data.isError) {
    return <p className="text-destructive">Could not load Pod payments. Try again shortly.</p>;
  }

  function select(next: RangeKind, historyYear?: number) {
    setKind(next);
    if (historyYear) setYear(historyYear);
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="-mx-1 border-b border-border px-1 py-3">
        <AccountingPinnedRange>
        <div className="flex min-w-0 gap-2 no-scrollbar overflow-x-auto" role="group" aria-label="Reporting range">
          {(
            [
              ["today", "Today"],
              ["month", "This Month"],
              ["quarter", "This Quarter"],
              ["year", "This Year"],
            ] as const
          ).map(([id, label]) => (
            <FilterButton key={id} pressed={kind === id} onClick={() => select(id)}>
              {label}
            </FilterButton>
          ))}
          {years.map((option) => (
            <FilterButton key={option} pressed={kind === "history" && year === option} onClick={() => select("history", option)}>
              {option}
            </FilterButton>
          ))}
        </div>
        </AccountingPinnedRange>
        <p className="mt-3 text-sm text-muted-foreground">{view.range.label}</p>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-serif text-2xl">Pod payments</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Successful Pod seat payments only. Separate from Subscription Payments on Books.
        </p>
        {unmatchedCents > 0 && (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Includes {formatUsd(unmatchedCents)} paid in Stripe that no member account matches yet. Shown as "Unmatched"; not counted in Books.
          </p>
        )}
        <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="min-w-0">
            <dt className="text-xs tracking-[0.12em] text-foreground/60 uppercase">Pod revenue</dt>
            <dd className="mt-1 font-serif text-3xl tabular-nums">{formatUsd(totalCents)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs tracking-[0.12em] text-foreground/60 uppercase">Payments</dt>
            <dd className="mt-1 font-serif text-3xl tabular-nums">{rows.length}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs tracking-[0.12em] text-foreground/60 uppercase">Books figure</dt>
            <dd className="mt-1 font-serif text-3xl tabular-nums">{formatUsd(view.flow.otherRevenueCents)}</dd>
          </div>
        </dl>
      </section>

      <PodPaymentList rows={rows} />
    </div>
  );
}

function PodPaymentList({ rows }: { rows: PodPaymentRow[] }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-serif text-2xl">Pod payment records</h2>
      <p className="mt-2 text-sm text-muted-foreground">Amount, type, date, and Pod name. Member names.</p>

      <ul className="mt-4 flex flex-col gap-3 md:hidden">
        {rows.length === 0 && <li className="py-4 text-sm text-muted-foreground">No Pod payments in this range.</li>}
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl border border-border bg-background p-4 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">{row.paymentType}</p>
                <p className="text-xs text-muted-foreground">{formatPaidAt(row.paidAt)}</p>
              </div>
              <p className="shrink-0 font-medium tabular-nums">{formatUsd(row.amountCents)}</p>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Pod</dt>
                <dd className="truncate">{row.podName}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Member</dt>
                <dd>{row.fullName || row.firstName || "Anonymous"}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>

      <div className="mt-4 hidden max-w-full overflow-x-auto md:block">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs tracking-[0.12em] text-primary uppercase">
            <tr>
              {["Date", "Type", "Pod", "Member", "Amount"].map((heading) => (
                <th key={heading} className="py-2 pr-3 font-medium">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="py-4 text-muted-foreground">
                  No Pod payments in this range.
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-border">
                <td className="py-3 pr-3 whitespace-nowrap">{formatPaidAt(row.paidAt)}</td>
                <td className="py-3 pr-3">{row.paymentType}</td>
                <td className="max-w-[220px] truncate py-3 pr-3">{row.podName}</td>
                <td className="py-3 pr-3">{row.fullName || row.firstName || "Anonymous"}</td>
                <td className="py-3 pr-3 tabular-nums">{formatUsd(row.amountCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function formatPaidAt(value: string) {
  const day = value.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    const time = value.includes("T") ? new Date(value).toUTCString() : formatIsoDate(day);
    return time;
  }
  return value || "—";
}

function FilterButton({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full border px-4 py-2 text-sm",
        pressed ? "border-transparent bg-secondary text-secondary-foreground" : "border-border text-muted-foreground",
      )}
    >
      {children}
    </button>
  );
}
