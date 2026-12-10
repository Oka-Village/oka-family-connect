import { useEffect, useState } from "react";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useIsStaff } from "@/hooks/use-is-admin";
import { useInfiniteQuery } from "@tanstack/react-query";
import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { Loader2, MapPin, Search, Users } from "lucide-react";
import { z } from "zod";

import { EmptyState } from "@/components/oka/empty-state";
import { MemberBadgeFilterChips, MemberBadgePills } from "@/components/oka/member-badges";
import { MemberAvatar } from "@/components/oka/profile-sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchDirectoryPage, type DirectoryCursor } from "@/lib/directory";
import { BADGE_FILTER_IDS, earnedBadgeIds, type MemberBadgeId } from "@/lib/member-badges";
import { INTENTIONS } from "@/lib/profile";
import { cn } from "@/lib/utils";
import { DealtHand } from "@/components/oka/dealt-hand";
import type { DirectoryMember } from "@/lib/directory";

const badgeSchema = z.enum(["", ...BADGE_FILTER_IDS] as [string, ...string[]]);

const searchSchema = z.object({
  q: fallback(z.string(), "").default(""),
  intention: fallback(z.string(), "").default(""),
  location: fallback(z.string(), "").default(""),
  badge: fallback(badgeSchema, "").default(""),
});

export const Route = createFileRoute("/_authenticated/directory")({
  validateSearch: zodValidator(searchSchema),
  head: () => ({
    meta: [
      { title: "Members — Oka" },
      { name: "description", content: "Meet the people of the Oka family." },
      { property: "og:title", content: "Members — Oka" },
      { property: "og:description", content: "Meet the people of the Oka family." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DirectoryPage,
});

function useDebounced(value: string, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

function DirectoryPage() {
  const staff = useIsStaff();
  if (staff.isPending) return null;
  if (!staff.data) return <Navigate to="/home" replace />;
  return <DirectoryContent />;
}

function DirectoryContent() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [q, setQ] = useState(search.q);
  const [loc, setLoc] = useState(search.location);
  const dq = useDebounced(q);
  const dloc = useDebounced(loc);
  const badge = (search.badge || "") as MemberBadgeId | "";

  useEffect(() => {
    if (dq !== search.q || dloc !== search.location) {
      void navigate({ search: (prev) => ({ ...prev, q: dq, location: dloc }), replace: true });
    }
  }, [dq, dloc, search.q, search.location, navigate]);

  const filters = { q: search.q, intention: search.intention, location: search.location, badge };
  const query = useInfiniteQuery({
    queryKey: ["directory", filters],
    queryFn: ({ pageParam }) => fetchDirectoryPage(filters, pageParam),
    initialPageParam: null as DirectoryCursor,
    getNextPageParam: (last) => last.next,
  });
  const members = query.data?.pages.flatMap((p) => p.members) ?? [];
  const filtered = Boolean(filters.q || filters.intention || filters.location || filters.badge);

  const fanCard = (m: DirectoryMember, front: boolean) => <Link to="/members/$memberId" params={{ memberId: m.id }} className="flex h-full min-h-0 flex-col bg-card">
    <MemberAvatar src={m.photo} name={m.display_name} className="h-[48%] w-full rounded-none sm:h-[60%]" badges={m.badges} />
    <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-5"><h3 className="text-xl leading-none text-foreground sm:text-2xl">{m.display_name ?? "Oka member"}</h3><p className="mt-1 text-xs text-muted-foreground sm:mt-2">{m.location ?? "Somewhere in the family"}</p></div>
  </Link>;

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-6 lg:px-10 lg:py-8">
      {members.length > 0 && <DealtHand items={members} itemKey={(m) => m.id} label="Members · dealt for you" title={<>Three people<br />to meet today</>} description="Chosen from shared intentions, places and the connections growing around you." secondaryAction={<Button variant="secondary" className="rounded-full px-6" onClick={() => document.getElementById("directory-search")?.focus()}><Search strokeWidth={1.5} />Search everyone</Button>} renderCard={fanCard} />}

      <div className="mt-10 flex items-center gap-4"><p className="section-label">Everyone · {members.length}</p><span className="h-px flex-1 bg-border" /></div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <label className="relative">
          <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-primary" strokeWidth={1.5} />
          <Input id="directory-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" className="rounded-full pl-11" />
        </label>
        <label className="relative">
          <MapPin className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-primary" strokeWidth={1.5} />
          <Input value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="Filter by location" className="rounded-full pl-11" />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {INTENTIONS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => void navigate({ search: (prev) => ({ ...prev, intention: prev.intention === t ? "" : t }) })}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm transition-colors",
              search.intention === t ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-secondary",
            )}
          >
            {t}
          </button>
        ))}
      </div>
      <MemberBadgeFilterChips
        className="mt-3"
        value={badge}
        onChange={(next) => void navigate({ search: (prev) => ({ ...prev, badge: next }) })}
      />

      {query.isLoading ? (
        <div className="flex justify-center py-24"><Loader2 className="size-6 animate-spin text-primary" strokeWidth={1.5} /></div>
      ) : query.isError ? (
        <p className="py-24 text-center text-muted-foreground">Members couldn't load just now. Please try again.</p>
      ) : members.length === 0 ? (
        <EmptyState
          icon={Users}
          label={filtered ? "No matches" : "Members"}
          title={filtered ? "No one matches that just yet" : "The family is still gathering"}
          description={filtered ? "Try a different name, place, intention or badge." : "As members join, their faces will appear here."}
        />
      ) : (
        <>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {members.map((m) => {
              const signals = m.badges;
              const showBadges = Boolean(signals && earnedBadgeIds(signals).length);
              return (
              <Link key={m.id} to="/members/$memberId" params={{ memberId: m.id }} className="surface-card discovery-card group flex flex-col items-center p-6 text-center">
                <MemberAvatar src={m.photo} name={m.display_name} className="size-24" badges={signals} />
                <p className="mt-4 font-serif text-2xl text-foreground group-hover:text-primary">{m.display_name ?? "Oka member"}</p>
                {m.location && (
                  <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="size-3.5 text-primary" strokeWidth={1.5} />{m.location}
                  </p>
                )}
                {showBadges && (
                  <div className="mt-3 flex justify-center">
                    <MemberBadgePills signals={signals} />
                  </div>
                )}
                {m.intentions.length > 0 && (
                  <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                    {m.intentions.slice(0, 3).map((t) => (
                      <span key={t} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground">{t}</span>
                    ))}
                    {m.intentions.length > 3 && <span className="px-1 text-xs text-muted-foreground">+{m.intentions.length - 3}</span>}
                  </div>
                )}
              </Link>
              );
            })}
          </div>
          {query.hasNextPage && (
            <div className="mt-10 flex justify-center">
              <Button variant="outline" className="rounded-full px-8" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
                {query.isFetchingNextPage && <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />} Show more members
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
