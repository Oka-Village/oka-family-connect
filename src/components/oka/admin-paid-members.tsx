import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { formatCents } from "@/lib/affiliates";
import { listAdminPaidMembers, type AdminPaidMemberRow } from "@/lib/admin-paid-members.functions";
import { cn } from "@/lib/utils";

type Filter = "all" | "subscribed" | "unpaid";

export function PaidMembersSection() {
  const list = useServerFn(listAdminPaidMembers);
  const query = useQuery({ queryKey: ["admin", "paid-members"], queryFn: () => list() });
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const members = useMemo(() => {
    const rows = query.data?.members ?? [];
    const needle = term.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === "subscribed" && !row.subscribed) return false;
      if (filter === "unpaid" && row.subscribed) return false;
      if (!needle) return true;
      return row.name.toLowerCase().includes(needle) || (row.email ?? "").toLowerCase().includes(needle);
    });
  }, [query.data?.members, term, filter]);

  if (query.isLoading) {
    return <Loader2 className="mt-10 size-6 animate-spin text-primary" strokeWidth={1.5} />;
  }
  if (query.isError) {
    return <p className="mt-10 text-sm text-destructive">Couldn’t load paid members. Try again shortly.</p>;
  }

  return (
    <section className="mt-10">
      <h2 className="font-serif text-3xl text-foreground">What are the paid members?</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Currently subscribed members, unpaid members, and payment history with Pod Payments separate from Subscription Payments.
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Subscribed now" value={String(query.data?.subscribedCount ?? 0)} />
        <Stat label="Not subscribed" value={String(query.data?.unpaidCount ?? 0)} />
        <Stat label="Shown" value={String(members.length)} />
      </dl>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} />
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search name or email"
            className="rounded-full pl-9"
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Paid filter">
          {(
            [
              ["all", "All"],
              ["subscribed", "Subscribed"],
              ["unpaid", "Not subscribed"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={cn(
                "rounded-full border px-4 py-2 text-sm",
                filter === id ? "border-transparent bg-secondary text-secondary-foreground" : "border-border text-muted-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <ul className="mt-6 flex flex-col gap-3">
        {members.length === 0 && <li className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">No members match this filter.</li>}
        {members.map((member) => (
          <MemberCard
            key={member.userId}
            member={member}
            open={openId === member.userId}
            onToggle={() => setOpenId((current) => (current === member.userId ? null : member.userId))}
          />
        ))}
      </ul>
    </section>
  );
}

function MemberCard({ member, open, onToggle }: { member: AdminPaidMemberRow; open: boolean; onToggle: () => void }) {
  return (
    <li className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-foreground">{member.name}</p>
            <span
              className={cn(
                "rounded-full px-3 py-0.5 text-xs",
                member.subscribed ? "bg-sage-light text-foreground" : "bg-muted text-muted-foreground",
              )}
            >
              {member.subscribed ? "Subscribed" : "Not subscribed"}
            </span>
          </div>
          {member.email && <p className="mt-1 truncate text-sm text-muted-foreground">{member.email}</p>}
          <p className="mt-2 text-sm text-muted-foreground">
            {member.membershipKind ? `Membership: ${member.membershipKind}` : "No membership row"}
            {member.periodEnd ? ` · period ends ${member.periodEnd.slice(0, 10)}` : ""}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm sm:text-right">
          <div>
            <p className="text-xs tracking-[0.12em] text-muted-foreground uppercase">Subscription</p>
            <p className="font-medium tabular-nums">{formatCents(member.subscriptionTotalCents)}</p>
          </div>
          <div>
            <p className="text-xs tracking-[0.12em] text-muted-foreground uppercase">Pod</p>
            <p className="font-medium tabular-nums">{formatCents(member.podTotalCents)}</p>
          </div>
        </div>
      </div>

      <button type="button" onClick={onToggle} className="mt-4 text-sm text-primary underline-offset-2 hover:underline">
        {open ? "Hide payment history" : "View payment history"}
      </button>

      {open && (
        <>
          <ul className="mt-4 flex flex-col gap-3 md:hidden">
            {member.payments.length === 0 && <li className="text-sm text-muted-foreground">No successful payments.</li>}
            {member.payments.map((payment) => (
              <li key={payment.id} className="rounded-xl border border-border bg-background p-3 text-sm">
                <div className="flex justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{payment.paymentType}</p>
                    <p className="text-xs text-muted-foreground">{new Date(payment.paidAt).toUTCString()}</p>
                  </div>
                  <p className="shrink-0 tabular-nums">{formatCents(payment.amountCents)}</p>
                </div>
                <p className="mt-2 text-muted-foreground">
                  {payment.planLabel}
                  {payment.podName ? ` · ${payment.podName}` : ""}
                </p>
                <p className="text-xs text-muted-foreground">Status: {payment.status}</p>
              </li>
            ))}
          </ul>

          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs tracking-[0.12em] text-primary uppercase">
                <tr>
                  {["Date", "Type", "Detail", "Status", "Amount"].map((heading) => (
                    <th key={heading} className="py-2 pr-3 font-medium">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {member.payments.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-3 text-muted-foreground">
                      No successful payments.
                    </td>
                  </tr>
                )}
                {member.payments.map((payment) => (
                  <tr key={payment.id} className="border-t border-border">
                    <td className="py-3 pr-3 whitespace-nowrap text-muted-foreground">{new Date(payment.paidAt).toUTCString()}</td>
                    <td className="py-3 pr-3">{payment.paymentType}</td>
                    <td className="py-3 pr-3 text-muted-foreground">
                      {payment.planLabel}
                      {payment.podName ? ` · ${payment.podName}` : ""}
                    </td>
                    <td className="py-3 pr-3 capitalize text-muted-foreground">{payment.status}</td>
                    <td className="py-3 pr-3 tabular-nums">{formatCents(payment.amountCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <dt className="text-xs tracking-[0.12em] text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-1 font-serif text-3xl tabular-nums text-foreground">{value}</dd>
    </div>
  );
}
