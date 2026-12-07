import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { InviteEarnSection } from "@/components/oka/invite-earn-section";
import { Bars, chartColors } from "@/components/oka/open-accounting-charts";
import { Button } from "@/components/ui/button";
import { useCurrentUserId } from "@/hooks/use-is-admin";
import {
  canFollowUp,
  fetchMyEarnings,
  statusLabel,
  type EarningsEvent,
  type MemberEarningsAccount,
} from "@/data/open-accounting/my-earnings";
import { formatCents } from "@/lib/affiliates";
import { EVENT_POINTS_RULES } from "@/lib/open-accounting/event-points";
import { monthLabel } from "@/lib/open-accounting/allocate";
import { formatShare } from "@/lib/open-accounting/format";
import { currentQuarter, daysUntilQuarterLock, groupByQuarter } from "@/lib/open-accounting/quarters";

export const Route = createFileRoute("/_authenticated/earnings")({
  head: () => ({
    meta: [
      { title: "My Earnings — Oka" },
      { name: "description", content: "Your invitations, referral and contribution earnings, and payout schedule." },
      { property: "og:title", content: "My Earnings — Oka" },
      { property: "og:description", content: "Your invitations, referral and contribution earnings, and payout schedule." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EarningsPage,
});

function formatIsoDate(iso: string) {
  if (!iso) return "—";
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function formatSigned(cents: number) {
  const formatted = formatCents(Math.abs(cents));
  if (cents > 0) return `+${formatted}`;
  if (cents < 0) return `−${formatted}`;
  return formatted;
}

function shortMonthLabel(id: string) {
  const [year, month] = id.split("-");
  if (!year || !month) return id;
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return names[Number(month) - 1] ?? id;
}

function EarningsPage() {
  const { data: uid } = useCurrentUserId();
  const [monthId, setMonthId] = useState<string | null>(null);

  const account = useQuery({
    queryKey: ["my-earnings", uid],
    enabled: !!uid,
    queryFn: () => fetchMyEarnings(uid!),
  });

  const data = account.data;
  const series = data?.monthSeries ?? [];
  const selectedMonthId = monthId && series.some((point) => point.id === monthId) ? monthId : series[series.length - 1]?.id ?? null;
  const selectedIndex = selectedMonthId ? series.findIndex((point) => point.id === selectedMonthId) : -1;
  const selectedMonth = selectedIndex >= 0 ? series[selectedIndex] : null;

  const yearChart = useMemo(
    () =>
      series.map((point) => ({
        label: shortMonthLabel(point.id),
        referral: point.referralCents / 100,
        contribution: point.contributionCents / 100,
      })),
    [series],
  );

  const conversion =
    selectedMonth && selectedMonth.invitedCount > 0
      ? Math.round((selectedMonth.payingCount / selectedMonth.invitedCount) * 100)
      : null;

  const eventPointsMonths = data?.eventPointsMonths ?? [];
  const hasEventPoints = eventPointsMonths.length > 0;
  const liveForSelected = selectedMonthId
    ? eventPointsMonths.find((row) => row.periodMonth === selectedMonthId)
    : undefined;
  const contributionThisMonthCents = liveForSelected
    ? liveForSelected.allocatedCents
    : (selectedMonth?.contributionCents ?? 0);

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 lg:py-16">
      <InviteEarnSection />

      {account.isLoading || !uid ? (
        <Loader2 className="mt-16 size-6 animate-spin text-primary" strokeWidth={1.5} />
      ) : account.isError ? (
        <div className="surface-card mt-16 p-6">
          <p className="text-sm text-destructive">Couldn&apos;t load your earnings.</p>
          <Button className="mt-4 rounded-full" variant="outline" onClick={() => void account.refetch()}>
            Try again
          </Button>
        </div>
      ) : data ? (
        <div className="mt-16">
          <article className="surface-card p-6">
            <p className="section-label">{data.balance.title}</p>
            <p className="mt-3 font-serif text-5xl tabular-nums text-foreground">{formatCents(Math.abs(data.balance.cents))}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {data.balance.tone === "offset"
                ? "This offsets future earnings. It is not a demand for immediate cash."
                : "After deductions and previous payouts. Subject to the payout schedule."}
            </p>
            <p className="mt-4 text-sm text-muted-foreground">Next payout {data.nextPayout.label}</p>
          </article>

          <YourPayments account={data} />

          <section className="mt-12">
            <h2 className="font-serif text-3xl text-foreground">Your earnings</h2>
            <p className="mt-2 text-sm text-muted-foreground">Figures for this member account from database payments synced with Stripe</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Metric label="Total earned" value={formatCents(data.earnedCents)} note="Approved referral and contribution earnings." />
              <Metric label="Referral earnings" value={formatCents(data.referralCents)} note="Approved credits from people you invited." />
              <Metric label="Contribution earnings" value={formatCents(data.contributionCents)} note="Approved event earnings after point conversion." />
              <Metric label="Adjustments" value={formatSigned(data.adjustmentCents)} note="Credits, minus advances and deductions." />
            </div>
          </section>

          {series.length > 0 && (
            <section className="mt-12">
              <p className="section-label">Earnings over the year</p>
              <div className="surface-card mt-4 p-6">
                <p className="text-sm text-muted-foreground">Approved referral credits and approved contribution cash by month.</p>
                <div className="mt-4 h-56" role="img" aria-label="Earnings over the year">
                  <YearBars data={yearChart} />
                </div>
              </div>
            </section>
          )}

          {selectedMonth && (
            <section className="mt-12">
              <p className="section-label">Referral performance</p>
              <div className="surface-card mt-4 p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    className="rounded-full"
                    variant="secondary"
                    disabled={selectedIndex <= 0}
                    onClick={() => setMonthId(series[selectedIndex - 1]?.id ?? null)}
                  >
                    Previous month
                  </Button>
                  <p className="px-2 font-medium text-foreground">{selectedMonth.label}</p>
                  <Button
                    type="button"
                    className="rounded-full"
                    variant="secondary"
                    disabled={selectedIndex >= series.length - 1}
                    onClick={() => setMonthId(series[selectedIndex + 1]?.id ?? null)}
                  >
                    Next month
                  </Button>
                </div>
                <dl className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                  <Stat label="Invited" value={String(selectedMonth.invitedCount)} />
                  <Stat label="Became paying" value={String(selectedMonth.payingCount)} />
                  <Stat label="Conversion" value={conversion === null ? "—" : `${conversion}%`} />
                  <Stat label="Earned this month" value={formatCents(selectedMonth.referralCents)} />
                  <Stat
                    label="Contribution this month"
                    value={formatCents(contributionThisMonthCents)}
                  />
                </dl>
                {liveForSelected && (
                  <p className="mt-3 text-sm text-muted-foreground">
                    Contribution uses Event points {liveForSelected.rulesVersion || EVENT_POINTS_RULES.version} (
                    {liveForSelected.status === "finalized" ? "finalized" : "provisional"}
                    {!EVENT_POINTS_RULES.adopted ? " preview" : ""}).
                  </p>
                )}
                {data.pendingCents > 0 && (
                  <p className="mt-4 text-sm text-muted-foreground">
                    {formatCents(data.pendingCents)} is estimated and not yet approved.
                  </p>
                )}
                <Bars
                  data={series.map((point) => ({ label: shortMonthLabel(point.id), value: point.invitedCount }))}
                  name="New invitations"
                  color={chartColors.terracotta}
                  money={false}
                  label="New invitations each month"
                />
                <Bars
                  data={series.map((point) => ({ label: shortMonthLabel(point.id), value: point.referralCents }))}
                  name="Referral income"
                  color={chartColors.sage}
                  money
                  label="Approved referral income each month"
                />
              </div>
            </section>
          )}

          <section className="mt-12">
            <p className="section-label">People you invited</p>
            {data.invites.length === 0 ? (
              <div className="surface-card mt-4 flex items-center gap-3 p-6 text-muted-foreground">
                <Users className="size-5 text-primary" strokeWidth={1.5} />
                No one yet — your first invitation is one message away.
              </div>
            ) : (
              <div className="surface-card mt-4 max-w-full overflow-x-auto">
                <table className="w-full min-w-180 text-left text-sm">
                  <thead className="text-xs uppercase tracking-widest text-muted-foreground">
                    <tr>
                      {["Name", "Registered", "Status", "Membership", "Reward", "Last payment", "Next action"].map((heading) => (
                        <th key={heading} className="px-4 py-3 font-medium">
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.invites.map((invite) => (
                      <tr key={invite.id} className="border-t border-border align-top">
                        <td className="px-4 py-3 font-medium text-foreground">{invite.firstName}</td>
                        <td className="px-4 py-3 text-muted-foreground">{formatIsoDate(invite.registered)}</td>
                        <td className="px-4 py-3 text-muted-foreground">{statusLabel(invite.status)}</td>
                        <td className="px-4 py-3 text-muted-foreground">{invite.membershipType ?? "Not shared"}</td>
                        <td className="px-4 py-3 text-foreground">
                          {formatCents(invite.earnedCents)}
                          {invite.pendingCents > 0 ? ` · ${formatCents(invite.pendingCents)} pending` : ""}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{invite.lastPayment ? formatIsoDate(invite.lastPayment) : "—"}</td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {canFollowUp(invite.status) ? "Follow-up available" : "Follow-up closed"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {hasEventPoints && <EventPointsMonthsSection account={data} />}

          <section className="mt-12">
            <p className="section-label">Contribution earnings</p>
            <div className="surface-card mt-4 p-6">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Eligible hosted events earn points toward the facilitator pool. Points stay visible here; dollars appear after
                the month statement converts them.
                {hasEventPoints
                  ? ` Showing Event points ${EVENT_POINTS_RULES.version}${EVENT_POINTS_RULES.adopted ? "" : " (provisional preview)"} when a statement line exists for you.`
                  : " Legacy contribution rows remain until a statement month is available."}
              </p>
              <dl className="mt-5 grid gap-4 sm:grid-cols-3">
                <Stat label="Events" value={String(data.events.length)} />
                <Stat
                  label="Points"
                  value={String(
                    hasEventPoints
                      ? eventPointsMonths.reduce((total, row) => total + row.points, 0)
                      : data.events.reduce((total, event) => total + event.points, 0),
                  )}
                />
                <Stat
                  label="Approved earnings"
                  value={formatCents(
                    hasEventPoints
                      ? eventPointsMonths
                          .filter((row) => row.status === "finalized")
                          .reduce((total, row) => total + row.allocatedCents, 0) || data.contributionCents
                      : data.contributionCents,
                  )}
                />
              </dl>
              {data.events.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">
                  Your contribution journey starts here.{" "}
                  <Link to="/events/new" className="text-primary hover:underline">
                    Create your first event
                  </Link>
                  .
                </p>
              ) : (
                <EventsList events={data.events} />
              )}
            </div>
          </section>

          <section className="mt-12">
            <p className="section-label">Advances, deductions, and balance</p>
            <div className="surface-card mt-4 p-6">
              <p className="text-sm text-muted-foreground">
                Net balance = approved earnings + credits − advances − deductions − previous payouts.
              </p>
              {data.statement.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">No advances, deductions, or credits yet.</p>
              ) : (
                <div className="mt-4 max-w-full overflow-x-auto">
                  <table className="w-full min-w-140 text-left text-sm">
                    <thead className="text-xs uppercase tracking-widest text-muted-foreground">
                      <tr>
                        {["Date", "Reason", "Reference", "Amount"].map((heading) => (
                          <th key={heading} className="py-2 pr-3 font-medium">
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.statement.map((row) => (
                        <tr key={row.id} className="border-t border-border">
                          <td className="py-3 pr-3 text-muted-foreground">{formatIsoDate(row.date)}</td>
                          <td className="py-3 pr-3 text-foreground">{row.reason}</td>
                          <td className="py-3 pr-3 text-muted-foreground">{row.reference ?? "—"}</td>
                          <td className="py-3 pr-3 text-foreground">
                            {row.kind === "credit" ? formatCents(row.cents) : formatSigned(-row.cents)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <dl className="mt-4 divide-y divide-border text-sm">
                <Line label="Approved earnings" value={formatCents(data.earnedCents)} />
                <Line
                  label="Credits"
                  value={formatCents(data.statement.filter((row) => row.kind === "credit").reduce((total, row) => total + row.cents, 0))}
                />
                <Line
                  label="Advances"
                  value={formatSigned(-data.statement.filter((row) => row.kind === "advance").reduce((total, row) => total + row.cents, 0))}
                />
                <Line
                  label="Deductions"
                  value={formatSigned(-data.statement.filter((row) => row.kind === "deduction").reduce((total, row) => total + row.cents, 0))}
                />
                <Line label="Previous payouts" value={formatSigned(-data.paidCents)} />
                <Line label={data.balance.title} value={formatSigned(data.balance.cents)} />
              </dl>
            </div>
          </section>

          <section className="mt-12">
            <p className="section-label">Payout schedule</p>
            <div className="surface-card mt-4 p-6">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Referral earnings are scheduled on the 20th of every month for the previous month. Contribution
                (Event points) earnings lock every 3 months and are paid on the 20th after the quarter ends.
              </p>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <Stat label="Current contribution quarter" value={currentQuarter().label} />
                <Stat label="Next quarterly payout" value={currentQuarter().payoutLabel} />
              </dl>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <Stat label="Current earnings period" value={data.nextPayout.coversLabel} />
                <Stat label="Next scheduled payout" value={data.nextPayout.label} />
                <Stat label="Pending approval" value={formatCents(data.pendingCents)} />
                <Stat label="Available payout" value={formatCents(Math.max(data.balance.cents, 0))} />
                <Stat label="Already paid" value={formatCents(data.paidCents)} />
              </dl>
              {data.payouts.length > 0 && (
                <div className="mt-4 max-w-full overflow-x-auto">
                  <table className="w-full min-w-140 text-left text-sm">
                    <thead className="text-xs uppercase tracking-widest text-muted-foreground">
                      <tr>
                        {["Date", "Covers", "Amount", "Status", "Method"].map((heading) => (
                          <th key={heading} className="py-2 pr-3 font-medium">
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.payouts.map((payout) => (
                        <tr key={payout.id} className="border-t border-border">
                          <td className="py-3 pr-3 text-muted-foreground">{formatIsoDate(payout.date)}</td>
                          <td className="py-3 pr-3 text-muted-foreground">{payout.covers}</td>
                          <td className="py-3 pr-3 text-foreground">{formatCents(payout.cents)}</td>
                          <td className="py-3 pr-3 text-muted-foreground">{payout.status}</td>
                          <td className="py-3 pr-3 text-muted-foreground">{payout.method ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function EventPointsMonthsSection({ account }: { account: MemberEarningsAccount }) {
  const months = account.eventPointsMonths;
  const nowQuarter = currentQuarter();
  const quarters = groupByQuarter(months);
  const thisQuarter = quarters.find((q) => q.id === nowQuarter.id);
  const daysLeft = daysUntilQuarterLock(nowQuarter);
  return (
    <section className="mt-12">
      <p className="section-label">This quarter&apos;s progress</p>
      <div className="surface-card mt-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-serif text-2xl text-foreground">{nowQuarter.label}</h3>
            <p className="mt-1 text-xs tracking-widest text-muted-foreground uppercase">
              Provisional · {daysLeft} {daysLeft === 1 ? "day" : "days"} until lock
            </p>
          </div>
          <p className="font-serif text-3xl tabular-nums text-foreground">
            ~{formatCents(thisQuarter?.allocatedCents ?? 0)}
          </p>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {nowQuarter.months.map((id) => {
            const row = thisQuarter?.monthsInData.find((m) => m.periodMonth === id);
            return (
              <div key={id}>
                <dt className="text-xs text-muted-foreground">{monthLabel(id)}</dt>
                <dd className="mt-0.5 tabular-nums text-foreground">{row ? `${row.points} points` : "—"}</dd>
              </div>
            );
          })}
          <div>
            <dt className="text-xs text-muted-foreground">Quarter total</dt>
            <dd className="mt-0.5 tabular-nums text-foreground">{thisQuarter?.points ?? 0} points</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm text-muted-foreground">
          Estimated until the quarter ends. Finalized on {nowQuarter.lockLabel} · paid on {nowQuarter.payoutLabel}.
        </p>
      </div>
      {quarters.filter((q) => q.id !== nowQuarter.id).length > 0 && (
        <ul className="mt-3 flex flex-col gap-3">
          {quarters
            .filter((q) => q.id !== nowQuarter.id)
            .map((q) => (
              <li key={q.id} className="surface-card grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-5">
                <div className="min-w-0">
                  <p className="font-serif text-xl text-foreground">{q.label}</p>
                  <p className="mt-1 text-xs tracking-widest text-muted-foreground uppercase">
                    {q.locked ? `Finalized · paid ${q.payoutLabel}` : "Provisional"} · {q.points} points
                  </p>
                </div>
                <p className="font-serif text-2xl tabular-nums text-foreground">{formatCents(q.allocatedCents)}</p>
              </li>
            ))}
        </ul>
      )}

      <p className="section-label mt-10">Event points by month</p>
      <p className="mt-2 text-sm text-muted-foreground">
        Your share of the facilitator pool by accounting month
        {!EVENT_POINTS_RULES.adopted ? " · v1 preview until adoption" : ""}.
      </p>
      <ul className="mt-4 flex flex-col gap-3">
        {months.map((row) => {
          const shareLabel =
            row.shareOfPoints == null
              ? "—"
              : formatShare(Math.round(row.shareOfPoints * 1_000), 1_000);
          const amountLabel =
            row.status === "finalized" ? "Final amount" : "Estimated amount";
          return (
            <li key={row.statementId} className="surface-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-serif text-2xl text-foreground">{monthLabel(row.periodMonth)}</h3>
                  <p className="mt-1 text-xs tracking-widest text-muted-foreground uppercase">
                    {row.status === "finalized" ? "Finalized" : "Provisional"}
                    {row.rulesVersion ? ` · ${row.rulesVersion}` : ""}
                    {!EVENT_POINTS_RULES.adopted && row.status === "provisional" ? " preview" : ""}
                  </p>
                </div>
                <p className="font-serif text-3xl tabular-nums text-foreground">{formatCents(row.allocatedCents)}</p>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-muted-foreground">Credited points</dt>
                  <dd className="mt-0.5 tabular-nums text-foreground">{row.points}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Share of points</dt>
                  <dd className="mt-0.5 tabular-nums text-foreground">{shareLabel}</dd>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-xs text-muted-foreground">{amountLabel}</dt>
                  <dd className="mt-0.5 tabular-nums text-foreground">{formatCents(row.allocatedCents)}</dd>
                </div>
              </dl>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function EventsList({ events }: { events: EarningsEvent[] }) {
  const showExtras = events.some(
    (event) =>
      (event.completions ?? 0) > 0 ||
      (event.ratings ?? 0) > 0 ||
      (event.sharers ?? 0) > 0 ||
      Object.values(event.pointsByAction ?? {}).some((value) => (value ?? 0) > 0),
  );

  return (
    <>
      <ul className="mt-4 flex flex-col gap-3 md:hidden">
        {events.map((event) => (
          <li key={event.id} className="rounded-2xl border border-border bg-background p-4 text-sm">
            <p className="font-medium text-foreground">{event.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatIsoDate(event.date)} · {event.number} · {event.status}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-2">
              <div>
                <dt className="text-xs text-muted-foreground">Registered</dt>
                <dd className="tabular-nums">{event.registered}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Verified</dt>
                <dd className="tabular-nums">{event.verified}</dd>
              </div>
              {(event.completions ?? 0) > 0 && (
                <div>
                  <dt className="text-xs text-muted-foreground">Completions</dt>
                  <dd className="tabular-nums">{event.completions}</dd>
                </div>
              )}
              {(event.sharers ?? 0) > 0 && (
                <div>
                  <dt className="text-xs text-muted-foreground">Sharers</dt>
                  <dd className="tabular-nums">{event.sharers}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-muted-foreground">Points</dt>
                <dd className="tabular-nums">{event.points}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Earnings</dt>
                <dd className="tabular-nums font-medium">{formatCents(event.earningsCents)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>

      <div className="mt-4 hidden max-w-full overflow-x-auto md:block">
        <table className="w-full min-w-180 text-left text-sm">
          <thead className="text-xs uppercase tracking-widest text-muted-foreground">
            <tr>
              {[
                "Event",
                "Date",
                "Number",
                "Status",
                "Registered",
                "Verified",
                ...(showExtras ? ["Completions", "Sharers"] : []),
                "Points",
                "Earnings",
              ].map((heading) => (
                <th key={heading} className="py-2 pr-3 font-medium">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id} className="border-t border-border">
                <td className="py-3 pr-3 font-medium text-foreground">{event.name}</td>
                <td className="py-3 pr-3 text-muted-foreground">{formatIsoDate(event.date)}</td>
                <td className="py-3 pr-3 text-muted-foreground">{event.number}</td>
                <td className="py-3 pr-3 text-muted-foreground">{event.status}</td>
                <td className="py-3 pr-3 text-muted-foreground">{event.registered}</td>
                <td className="py-3 pr-3 text-muted-foreground">{event.verified}</td>
                {showExtras && (
                  <>
                    <td className="py-3 pr-3 text-muted-foreground">{event.completions ?? 0}</td>
                    <td className="py-3 pr-3 text-muted-foreground">{event.sharers ?? 0}</td>
                  </>
                )}
                <td className="py-3 pr-3 text-muted-foreground">{event.points}</td>
                <td className="py-3 pr-3 text-foreground">{formatCents(event.earningsCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function YourPayments({ account }: { account: MemberEarningsAccount }) {
  const payments = account.payments;
  return (
    <section className="mt-12">
      <h2 className="font-serif text-3xl text-foreground">Your payments</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Successful payments you made to One World Family. Pending or failed charges are not listed.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Metric label="Total paid" value={formatCents(payments.totalCents)} note="All successful payments." />
        <Metric label="Subscription payments" value={formatCents(payments.subscriptionCents)} note="Membership and founding payments." />
        <Metric label="Pod payments" value={formatCents(payments.podCents)} note="Pod seat payments only." />
      </div>

      <ul className="mt-6 flex flex-col gap-3 md:hidden">
        {payments.rows.length === 0 && (
          <li className="surface-card p-4 text-sm text-muted-foreground">No successful payments yet.</li>
        )}
        {payments.rows.map((row) => (
          <li key={row.id} className="surface-card p-4 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium text-foreground">{row.paymentType}</p>
                <p className="text-xs text-muted-foreground">{formatPaymentDateTime(row.paidAt)} · {row.planLabel}</p>
              </div>
              <p className="shrink-0 font-medium tabular-nums text-foreground">{formatCents(row.amountCents)}</p>
            </div>
            {row.podName && <p className="mt-2 text-sm text-muted-foreground">Pod: {row.podName}</p>}
            <p className="mt-1 text-xs text-muted-foreground">Status: {row.status}</p>
          </li>
        ))}
      </ul>

      <div className="surface-card mt-6 hidden overflow-x-auto md:block">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs tracking-[0.12em] text-primary uppercase">
            <tr>
              {["Date", "Type", "Detail", "Status", "Amount"].map((heading) => (
                <th key={heading} className="px-4 py-3 font-medium">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {payments.rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-4 text-muted-foreground">
                  No successful payments yet.
                </td>
              </tr>
            )}
            {payments.rows.map((row) => (
              <tr key={row.id} className="border-t border-border">
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{formatPaymentDateTime(row.paidAt)}</td>
                <td className="px-4 py-3 text-foreground">{row.paymentType}</td>
                <td className="px-4 py-3 text-muted-foreground">
                  {row.planLabel}
                  {row.podName ? ` · ${row.podName}` : ""}
                </td>
                <td className="px-4 py-3 capitalize text-muted-foreground">{row.status}</td>
                <td className="px-4 py-3 tabular-nums text-foreground">{formatCents(row.amountCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function formatPaymentDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso || "—";
  return date.toUTCString();
}

function YearBars({ data }: { data: { label: string; referral: number; contribution: number }[] }) {
  const compactUsd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 });
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={chartColors.sand} vertical={false} />
        <XAxis dataKey="label" tick={{ fill: chartColors.ink, fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={(value: number) => compactUsd.format(value)} tick={{ fill: chartColors.ink, fontSize: 12 }} axisLine={false} tickLine={false} width={56} />
        <Tooltip
          formatter={(value, name) => [compactUsd.format(Number(value)), String(name)]}
          contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))" }}
        />
        <Bar dataKey="referral" name="Referral" stackId="earn" fill={chartColors.terracotta} isAnimationActive={false} />
        <Bar dataKey="contribution" name="Contribution" stackId="earn" fill={chartColors.sage} radius={[6, 6, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <article className="surface-card p-5">
      <h3 className="section-label">{label}</h3>
      <p className="mt-3 font-serif text-3xl tabular-nums text-foreground">{value}</p>
      <p className="mt-2 text-sm text-muted-foreground">{note}</p>
    </article>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="section-label">{label}</dt>
      <dd className="mt-1 font-serif text-2xl tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-serif text-2xl tabular-nums text-foreground">{value}</dd>
    </div>
  );
}
