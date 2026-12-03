import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  classifyEventPointsRpcError,
  fetchOpenAccountingEventPointsMonth,
  liveFacilitatorName,
  liveMonthToStatement,
  recentBangkokMonthIds,
  type LiveMonthEvent,
  type OpenAccountingEventPointsMonth,
} from "@/data/open-accounting/event-points-live";
import { useIsStaff } from "@/hooks/use-is-admin";
import { finalizeStatementFn, refreshProvisionalStatementFn } from "@/lib/event-points.functions";
import {
  ACCOUNTING_TIMEZONE,
  EVENT_POINTS_RULES,
  eventPoolShareCents,
  pointsActionLabels,
  type EventPointTotals,
  type MonthStatement,
} from "@/lib/open-accounting/event-points";
import { formatCount, formatUsd } from "@/lib/open-accounting/format";
import { monthLabel } from "@/lib/open-accounting/allocate";
import { cn } from "@/lib/utils";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { matchesQuery } from "@/lib/search-match";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

function formatPercent(shareOfPoints: number) {
  if (!Number.isFinite(shareOfPoints) || shareOfPoints <= 0) return "0%";
  const tenths = Math.round(shareOfPoints * 1_000);
  const whole = Math.trunc(tenths / 10);
  const fraction = Math.abs(tenths % 10);
  return fraction === 0 ? `${whole}%` : `${whole}.${fraction}%`;
}

function formatUpdatedAt(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    timeZone: ACCOUNTING_TIMEZONE,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function OpenAccountingEventPoints() {
  const queryClient = useQueryClient();
  const { data: isStaff } = useIsStaff();
  const monthOptions = useMemo(() => recentBangkokMonthIds(6), []);
  const [monthId, setMonthId] = useState(monthOptions[0] ?? "");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [finalizeNote, setFinalizeNote] = useState<string | null>(null);
  const [revenueDollars, setRevenueDollars] = useState("");

  const liveQuery = useQuery({
    queryKey: ["oa-event-points-month", monthId],
    queryFn: () => fetchOpenAccountingEventPointsMonth(monthId),
    enabled: Boolean(monthId),
  });
  const load = liveQuery.data;
  const live = load?.status === "ok" ? load.data : null;
  const statement = live ? liveMonthToStatement(live) : null;
  const nameOf = (id: string) => liveFacilitatorName(live, id);
  const leaders = statement?.leaderFacilitatorIds.map((id) => nameOf(id)).join(", ") || "—";
  const allocatedCents = statement?.allocations.reduce((sum, row) => sum + row.allocatedCents, 0) ?? 0;
  const selectedEvent =
    live?.events.find((event) => event.eventId === selectedEventId) ?? live?.events[0] ?? null;

  const refreshMutation = useMutation({
    mutationFn: async () => {
      const trimmed = revenueDollars.trim();
      const eligibleRevenueCents =
        trimmed === "" ? null : Math.round(Number(trimmed.replace(/[^0-9.-]/g, "")) * 100);
      if (eligibleRevenueCents != null && (!Number.isFinite(eligibleRevenueCents) || eligibleRevenueCents < 0)) {
        throw new Error("Enter a valid eligible revenue amount in dollars.");
      }
      return refreshProvisionalStatementFn({
        data: { monthId, eligibleRevenueCents },
      });
    },
    onSuccess: async () => {
      setFinalizeNote(
        `Rebuilt event-point actions from RSVP/attendance (and reviews/shares if any), then refreshed the provisional statement for ${monthLabel(monthId)}.`,
      );
      await queryClient.invalidateQueries({ queryKey: ["oa-event-points-month", monthId] });
    },
    onError: (error: Error) => {
      const classified = classifyEventPointsRpcError(error.message || "");
      setFinalizeNote(classified.message);
    },
  });

  const finalizeMutation = useMutation({
    mutationFn: () => finalizeStatementFn({ data: { monthId } }),
    onSuccess: async () => {
      setFinalizeNote(`${monthLabel(monthId)} is finalized. Locked totals stay as they are.`);
      await queryClient.invalidateQueries({ queryKey: ["oa-event-points-month", monthId] });
    },
    onError: (error: Error) => {
      const classified = classifyEventPointsRpcError(error.message || "");
      setFinalizeNote(classified.message);
    },
  });

  const monthRowRef = useRef<HTMLDivElement>(null);
  const [showCompact, setShowCompact] = useState(false);
  const [stickySlot, setStickySlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setStickySlot(document.getElementById("oa-sticky-extra"));
    const row = monthRowRef.current;
    if (!row) return;
    const check = () => {
      const offset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--oa-sticky-offset") || "0");
      setShowCompact(row.getBoundingClientRect().bottom < offset);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);
  const monthText = (id: string) =>
    monthLabel(id) +
    (live?.statement.periodMonth === id
      ? live.statement.status === "provisional"
        ? " · Provisional"
        : " · Finalized"
      : "");
  const selectMonth = (id: string, scrollUp: boolean) => {
    setMonthId(id);
    setSelectedEventId(null);
    setFinalizeNote(null);
    setRevenueDollars("");
    if (scrollUp) {
      const anchor = document.querySelector<HTMLElement>("[data-tabs-anchor]");
      const offset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--oa-tabs-top") || "0");
      if (anchor) window.scrollTo({ top: anchor.getBoundingClientRect().top + window.scrollY - offset });
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="section-label">Live</p>
            <h2 className="mt-1 font-serif text-2xl">Event points & facilitator earnings</h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
              Per-member scoring (up to {EVENT_POINTS_RULES.maxPerMemberPerEvent} points) funds a{" "}
              {EVENT_POINTS_RULES.poolPercent}% facilitator pool. Pay is proportional to each facilitator&apos;s credited
              points — never an equal pot per event. An event counts in the Asia/Bangkok month it ends.
            </p>
          </div>
          {statement && <StatusBadge status={statement.status} />}
        </div>

        <div ref={monthRowRef} className="mt-4 flex min-w-0 gap-2 no-scrollbar overflow-x-auto" role="group" aria-label="Accounting month">
          {monthOptions.map((id) => (
            <FilterButton key={id} pressed={id === monthId} onClick={() => selectMonth(id, false)}>
              {monthText(id)}
            </FilterButton>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {liveQuery.isFetching ? "Loading statement… · " : ""}
          {statement
            ? `Updated ${formatUpdatedAt(statement.updatedAt)} · Rules ${statement.rulesVersion}`
            : load?.status === "missing_schema"
              ? "Schema not applied"
              : load?.status === "error"
                ? "Load error"
                : "No statement for this month yet"}
        </p>
      </div>

      {showCompact &&
        stickySlot &&
        createPortal(
          <div
            className="mt-2 flex min-w-0 gap-1.5 no-scrollbar overflow-x-auto [mask-image:linear-gradient(to_right,black_85%,transparent)]"
            role="group"
            aria-label="Accounting month (pinned)"
          >
            {monthOptions.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === monthId}
                onClick={() => selectMonth(id, true)}
                className={
                  "h-7 shrink-0 whitespace-nowrap rounded-full px-3 text-xs transition-colors " +
                  (id === monthId ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary")
                }
              >
                {monthText(id)}
              </button>
            ))}
          </div>,
          stickySlot,
        )}

      {liveQuery.isError ? (
        <Card title="Couldn’t load event points">
          <p className="mt-2 text-sm text-destructive" role="alert">
            {(liveQuery.error as Error)?.message ||
              "Check that the Event Points tables are applied, then try again."}
          </p>
        </Card>
      ) : load?.status === "missing_schema" ? (
        <MissingSchemaState message={load.message} note={finalizeNote} />
      ) : load?.status === "error" ? (
        <Card title="Couldn’t load event points">
          <p className="mt-2 text-sm text-destructive" role="alert">
            {load.message}
          </p>
        </Card>
      ) : !statement ? (
        <EmptyMonthState
          monthId={monthId}
          isStaff={isStaff === true}
          revenueDollars={revenueDollars}
          onRevenueDollars={setRevenueDollars}
          onRefresh={() => refreshMutation.mutate()}
          refreshBusy={refreshMutation.isPending}
          note={finalizeNote}
        />
      ) : (
        <>
          <MonthSummary statement={statement} leaders={leaders} allocatedCents={allocatedCents} />

          {isStaff === true && (
            <StaffMonthControls
              statement={statement}
              revenueDollars={revenueDollars}
              onRevenueDollars={setRevenueDollars}
              onRefresh={() => refreshMutation.mutate()}
              onFinalize={() => finalizeMutation.mutate()}
              refreshBusy={refreshMutation.isPending}
              finalizeBusy={finalizeMutation.isPending}
              note={finalizeNote}
            />
          )}

          <div className="grid gap-6 lg:grid-cols-5">
            <div className="min-w-0 lg:col-span-3">
              <FacilitatorBreakdown statement={statement} nameOf={nameOf} />
            </div>
            <div className="min-w-0 lg:col-span-2">
              <RulesPanel />
            </div>
          </div>

          <LiveActionAggregates live={live} />

          <EventBrowser
            key={monthId}
            events={live?.events ?? []}
            selectedEvent={selectedEvent}
            onSelect={setSelectedEventId}
            statement={statement}
            nameOf={nameOf}
          />
        </>
      )}
    </div>
  );
}

function MissingSchemaState({ message, note }: { message: string; note: string | null }) {
  return (
    <Card title="Event Points schema missing">
      <p className="mt-2 text-sm leading-relaxed text-destructive" role="alert">
        {message}
      </p>
      <p className="mt-3 text-sm text-muted-foreground">
        Until migration <span className="font-medium text-foreground">0050_event_points_v1</span> is applied on this
        database, statements cannot be created and this tab stays empty. After apply, use{" "}
        <span className="font-medium text-foreground">Refresh provisional</span> for each Bangkok month you need.
      </p>
      {note && (
        <p className="mt-3 text-sm text-muted-foreground" role="status">
          {note}
        </p>
      )}
    </Card>
  );
}

function EmptyMonthState({
  monthId,
  isStaff,
  revenueDollars,
  onRevenueDollars,
  onRefresh,
  refreshBusy,
  note,
}: {
  monthId: string;
  isStaff: boolean;
  revenueDollars: string;
  onRevenueDollars: (value: string) => void;
  onRefresh: () => void;
  refreshBusy: boolean;
  note: string | null;
}) {
  return (
    <Card title={`No statement for ${monthLabel(monthId)}`}>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        There is no facilitator monthly statement for this Bangkok month yet. Staff{" "}
        <span className="font-medium text-foreground">Refresh provisional</span> rebuilds{" "}
        <span className="font-medium text-foreground">event_point_actions</span> from existing RSVPs and attendance
        (plus reviews/shares if any), then creates the month statement this screen reads.
      </p>
      {isStaff ? (
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-medium">
            Eligible revenue (USD, optional)
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={revenueDollars}
              onChange={(event) => onRevenueDollars(event.target.value)}
              placeholder="Leave blank for computed total"
              className="mt-2 w-full max-w-xs rounded-2xl border border-border bg-background px-4 py-2 text-sm tabular-nums"
            />
          </label>
          <button
            type="button"
            disabled={refreshBusy}
            onClick={onRefresh}
            className="rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
          >
            {refreshBusy ? "Rebuilding…" : "Refresh provisional"}
          </button>
          {note && (
            <p className="text-sm text-muted-foreground" role="status">
              {note}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">Ask staff to refresh this month when ready.</p>
      )}
    </Card>
  );
}

function StaffMonthControls({
  statement,
  revenueDollars,
  onRevenueDollars,
  onRefresh,
  onFinalize,
  refreshBusy,
  finalizeBusy,
  note,
}: {
  statement: MonthStatement;
  revenueDollars: string;
  onRevenueDollars: (value: string) => void;
  onRefresh: () => void;
  onFinalize: () => void;
  refreshBusy: boolean;
  finalizeBusy: boolean;
  note: string | null;
}) {
  const isOpen = statement.status === "provisional";
  return (
    <Card title="Staff controls">
      <p className="mt-2 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">Refresh provisional</span> rebuilds point actions for this
        Bangkok month from RSVP/attendance (and reviews/shares if present), then rewrites the provisional statement.
        Finalize after the review window. Leave revenue blank to keep the computed eligible total.
      </p>
      <label className="mt-4 block text-sm font-medium">
        Eligible revenue (USD)
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          value={revenueDollars}
          onChange={(event) => onRevenueDollars(event.target.value)}
          placeholder={String(statement.eligibleRevenueCents / 100)}
          className="mt-2 w-full max-w-xs rounded-2xl border border-border bg-background px-4 py-2 text-sm tabular-nums"
        />
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={refreshBusy || !isOpen}
          onClick={onRefresh}
          className="rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
        >
          {refreshBusy ? "Refreshing…" : "Refresh provisional"}
        </button>
        <button
          type="button"
          disabled={finalizeBusy || !isOpen}
          onClick={onFinalize}
          className="rounded-full bg-secondary px-4 py-2 text-sm text-foreground disabled:opacity-50"
        >
          {finalizeBusy ? "Finalizing…" : isOpen ? "Finalize month" : "Already finalized"}
        </button>
      </div>
      {note && <p className="mt-3 text-sm text-muted-foreground">{note}</p>}
    </Card>
  );
}

function LiveActionAggregates({ live }: { live: OpenAccountingEventPointsMonth | null }) {
  if (!live) return null;
  return (
    <Card title="Open Accounting · Actions">
      <p className="mt-2 text-sm text-muted-foreground">
        Aggregated event-point actions for eligible events ending in this Bangkok month.
      </p>
      {live.actionAggregates.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No action rows for this month yet.</p>
      ) : (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {live.actionAggregates.map((row) => (
            <li
              key={row.actionType}
              className="flex items-center justify-between gap-3 rounded-2xl border border-border px-4 py-3 text-sm"
            >
              <span className="capitalize text-muted-foreground">{row.actionType.replaceAll("_", " ")}</span>
              <span className="tabular-nums">
                {formatCount(row.count)} · {formatCount(row.points)} pts
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function MonthSummary({
  statement,
  leaders,
  allocatedCents,
}: {
  statement: MonthStatement;
  leaders: string;
  allocatedCents: number;
}) {
  const figures = [
    { label: "Eligible events held", value: formatCount(statement.eligibleEventCount) },
    { label: "Total points", value: formatCount(statement.totalEventPoints) },
    { label: "Points leader", value: leaders },
    { label: "Eligible revenue", value: formatUsd(statement.eligibleRevenueCents) },
    { label: `${EVENT_POINTS_RULES.poolPercent}% facilitator pool`, value: formatUsd(statement.facilitatorPoolCents) },
    { label: "Amount allocated", value: formatUsd(allocatedCents) },
    { label: "Undistributed balance", value: formatUsd(statement.undistributedCents) },
  ];

  return (
    <Card title="Open Accounting · Month">
      <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {figures.map((figure) => (
          <div key={figure.label}>
            <dt className="text-xs font-medium tracking-[0.12em] text-foreground/60 uppercase">{figure.label}</dt>
            <dd className="mt-1 font-serif text-2xl tabular-nums">{figure.value}</dd>
          </div>
        ))}
      </dl>
      {statement.undistributedCents > 0 && (
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          This month has no eligible points (or a leftover pool), so the balance is held undistributed until finance
          decides carry-forward vs hold.
        </p>
      )}
    </Card>
  );
}

function FacilitatorBreakdown({
  statement,
  nameOf,
}: {
  statement: MonthStatement;
  nameOf: (id: string) => string;
}) {
  return (
    <Card title="Facilitator breakdown">
      <p className="mt-2 text-sm text-muted-foreground">
        Aggregate credited points and allocated share. Individual attendee responses stay in private views.
      </p>
      {statement.allocations.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No facilitator allocations for this month.</p>
      ) : (
        <>
          <ul className="mt-4 flex flex-col gap-3 md:hidden">
            {statement.allocations.map((row) => (
              <li key={row.facilitatorId} className="rounded-2xl border border-border bg-background p-4 text-sm">
                <p className="font-medium">{nameOf(row.facilitatorId)}</p>
                <dl className="mt-3 grid grid-cols-2 gap-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">Points</dt>
                    <dd className="tabular-nums">{formatCount(row.points)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Share</dt>
                    <dd className="tabular-nums">{formatPercent(row.shareOfPoints)}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-muted-foreground">Allocated</dt>
                    <dd className="font-medium tabular-nums">{formatUsd(row.allocatedCents)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full min-w-130 text-left text-sm">
              <thead className="text-xs tracking-[0.12em] text-primary uppercase">
                <tr>
                  {["Facilitator", "Credited points", "Share of points", "Amount allocated"].map((heading) => (
                    <th key={heading} className="py-2 pr-3 font-medium">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {statement.allocations.map((row) => (
                  <tr key={row.facilitatorId} className="border-t border-border">
                    <td className="py-3 pr-3 font-medium">{nameOf(row.facilitatorId)}</td>
                    <td className="py-3 pr-3 tabular-nums">{formatCount(row.points)}</td>
                    <td className="py-3 pr-3 tabular-nums">{formatPercent(row.shareOfPoints)}</td>
                    <td className="py-3 pr-3 tabular-nums">{formatUsd(row.allocatedCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

function EventBrowser({
  events,
  selectedEvent,
  onSelect,
  statement,
  nameOf,
}: {
  events: LiveMonthEvent[];
  selectedEvent: LiveMonthEvent | null;
  onSelect: (id: string) => void;
  statement: MonthStatement;
  nameOf: (id: string) => string;
}) {
  const [query, setQuery] = useState("");
  const [creator, setCreator] = useState("all");
  const [creatorOpen, setCreatorOpen] = useState(false);
  const creators = useMemo(
    () => [...new Set(events.map((e) => e.hostName).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [events],
  );
  const filtered = events.filter(
    (e) => (creator === "all" || e.hostName === creator) && matchesQuery(query, [e.title]),
  );
  const shown = filtered.find((e) => e.eventId === selectedEvent?.eventId) ?? filtered[0] ?? null;
  return (
    <Card title="Open Accounting · Event">
      <p className="mt-2 text-sm text-muted-foreground">
        Eligible events ending in this month, with points by action and host credit.
      </p>
      {events.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No eligible events in this month.</p>
      ) : (
        <>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary" strokeWidth={1.5} />
            <input
              type="search"
              aria-label="Search by event name"
              placeholder="Search by event name…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-10 w-full rounded-full border border-border bg-background pl-10 pr-4 text-sm"
            />
          </div>
          <Popover open={creatorOpen} onOpenChange={setCreatorOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-label="Filter by creator"
                aria-expanded={creatorOpen}
                className="h-10 min-w-0 w-full justify-between rounded-full font-normal"
              >
                <span className="truncate">{creator === "all" ? "All creators" : creator}</span>
                <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] rounded-2xl p-0">
              <Command>
                <CommandInput aria-label="Search creators" placeholder="Search creators…" />
                <CommandList className="max-h-[min(300px,var(--radix-popover-content-available-height))]">
                  <CommandEmpty>No creators found.</CommandEmpty>
                  <CommandGroup>
                    <CommandItem value="All creators" onSelect={() => { setCreator("all"); setCreatorOpen(false); }}>
                      <span className="min-w-0 flex-1">All creators</span>
                      {creator === "all" && <Check className="text-primary" strokeWidth={1.5} />}
                    </CommandItem>
                    {creators.map((name) => (
                      <CommandItem key={name} value={name} onSelect={() => { setCreator(name); setCreatorOpen(false); }}>
                        <span className="min-w-0 flex-1 break-words">{name}</span>
                        {creator === name && <Check className="text-primary" strokeWidth={1.5} />}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
        {filtered.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No events match.{" "}
            <button type="button" className="text-primary underline" onClick={() => { setQuery(""); setCreator("all"); }}>
              Clear filters
            </button>
          </p>
        ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
          <ul className="flex max-h-112 flex-col gap-2 overflow-y-auto pr-1">
            {filtered.map((event) => (
              <li key={event.eventId}>
                <button
                  type="button"
                  onClick={() => onSelect(event.eventId)}
                  className={cn(
                    "w-full rounded-2xl border px-3 py-3 text-left text-sm",
                    shown?.eventId === event.eventId
                      ? "border-transparent bg-secondary text-secondary-foreground"
                      : "border-border text-foreground",
                  )}
                >
                  <span className="block font-medium">{event.title}</span>
                  <span className="mt-1 block text-xs text-muted-foreground tabular-nums">
                    {formatCount(event.totals.totalEventPoints)} pts · {event.hostName}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {shown ? (
            <EventDetail event={shown.totals} statement={statement} nameOf={nameOf} hostName={shown.hostName} />
          ) : (
            <p className="text-sm text-muted-foreground">Choose an event.</p>
          )}
        </div>
        )}
        </>
      )}
    </Card>
  );
}

function EventDetail({
  event,
  statement,
  nameOf,
  hostName,
}: {
  event: EventPointTotals;
  statement: MonthStatement;
  nameOf: (id: string) => string;
  hostName: string;
}) {
  const metrics = [
    { label: "Unique RSVPs", value: formatCount(event.uniqueRsvps) },
    { label: "Verified attendees", value: formatCount(event.verifiedAttendees) },
    { label: "Completions", value: formatCount(event.completions) },
    { label: "Rating count", value: formatCount(event.ratingCount) },
    { label: "Written reviews", value: formatCount(event.writtenReviewCount) },
    { label: "Members who shared", value: formatCount(event.uniqueSharers) },
    { label: "Event points", value: formatCount(event.totalEventPoints) },
  ];
  const poolShare = eventPoolShareCents(
    statement.facilitatorPoolCents,
    event.totalEventPoints,
    statement.totalEventPoints,
  );
  const hostAllocation = statement.allocations.find((row) => row.facilitatorId === event.hostId);

  return (
    <div className="rounded-2xl border border-border bg-background p-4">
      <h3 className="font-serif text-xl">{event.title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Host {hostName || nameOf(event.hostId)} · {event.monthId}
      </p>

      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {metrics.map((metric) => (
          <div key={metric.label}>
            <dt className="text-xs text-muted-foreground">{metric.label}</dt>
            <dd className="mt-0.5 font-medium tabular-nums">{metric.value}</dd>
          </div>
        ))}
      </dl>

      <h4 className="mt-5 text-xs font-medium tracking-[0.12em] text-foreground/60 uppercase">Points by action</h4>
          <ul className="mt-2 space-y-1 text-sm">
        {(
          [
            ["RSVP", event.pointsByAction.rsvp],
            ["Attend", event.pointsByAction.attend],
            ["Complete", event.pointsByAction.complete],
            ["Rating", event.pointsByAction.rating],
            ["Written review", event.pointsByAction.writtenReview],
            ["Share", event.pointsByAction.share],
          ] as const
        ).map(([label, points]) => (
          <li key={label} className="flex justify-between gap-3 border-b border-border py-1.5 last:border-0">
            <span>{label}</span>
            <span className="tabular-nums text-muted-foreground">{formatCount(points)}</span>
              </li>
            ))}
          </ul>

      <h4 className="mt-5 text-xs font-medium tracking-[0.12em] text-foreground/60 uppercase">Host credit</h4>
      <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
            <div>
          <dt className="text-xs text-muted-foreground">This event’s pool share</dt>
          <dd className="font-medium tabular-nums">{formatUsd(poolShare)}</dd>
            </div>
            <div>
          <dt className="text-xs text-muted-foreground">Host month allocation</dt>
          <dd className="font-medium tabular-nums">
                    {hostAllocation ? formatUsd(hostAllocation.allocatedCents) : "—"}
                  </dd>
                </div>
              </dl>
            </div>
  );
}

function RulesPanel() {
  const rows = pointsActionLabels();
  return (
    <Card title="Point rules">
      <p className="mt-2 text-sm text-muted-foreground">
        Maximum {EVENT_POINTS_RULES.maxPerMemberPerEvent} points per member per event. Host actions on their own event
        score zero. Size and create bonuses are not included.
      </p>
      <h4 className="mt-5 text-xs font-medium tracking-[0.12em] text-foreground/60 uppercase">Member actions</h4>
      <ul className="mt-3 space-y-3 text-sm">
        {rows.map((row) => (
          <li key={row.type} className="flex items-start justify-between gap-3 border-b border-border pb-2 last:border-0">
            <span>{row.label}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{row.points}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        Pool = eligible subscription revenue × {EVENT_POINTS_RULES.poolPercent}%. Pay is points-share across facilitators.
        Accounting month uses Asia/Bangkok end time. Reviews close{" "}
        {EVENT_POINTS_RULES.reviewWindowHoursAfterEvent} hours after each event ends.
      </p>
    </Card>
  );
}

function StatusBadge({ status }: { status: MonthStatement["status"] }) {
  return (
    <span
      className={cn(
        "rounded-full px-3 py-1 text-xs font-medium tracking-[0.08em] uppercase",
        status === "finalized" ? "bg-secondary text-secondary-foreground" : "bg-primary/10 text-primary",
      )}
    >
      {status === "finalized" ? "Finalized" : "Provisional"}
    </span>
  );
}

function FilterButton({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full px-3 py-1.5 text-sm",
        pressed ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h3 className="font-serif text-xl">{title}</h3>
      {children}
    </section>
  );
}
