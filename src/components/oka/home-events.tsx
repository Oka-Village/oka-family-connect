import { useQuery } from "@tanstack/react-query";

import { EventCard, FeaturedEvent } from "@/components/oka/event-card";
import { compareActiveEvents, isEventLive } from "@/lib/event-live";
import { groupEventSeries } from "@/lib/event-series";
import { fetchMyRsvps, type EventRow } from "@/lib/events";
import { fetchPublicEvents } from "@/lib/public-events.functions";

type Item = { event: EventRow; seriesLabel: string | null };

/**
 * Home: live spotlight when a session is in progress, the member's upcoming
 * RSVPs, plus — always — up to 3 featured upcoming events they haven't joined
 * yet. Uses the same public catalog path as /events so live sessions stay visible.
 */
export function HomeEvents() {
  const q = useQuery({
    queryKey: ["home-next-events"],
    queryFn: async () => {
      const all = await fetchPublicEvents({}, { limit: 100 });
      const rsvps = await fetchMyRsvps(all.map((e) => e.id));
      const live = groupEventSeries(
        all.filter((e) => e.status === "published" && isEventLive(e)).sort((a, b) => compareActiveEvents(a, b)),
        "upcoming",
      )
        .slice(0, 1)
        .map((item) => ({ event: item.event, seriesLabel: item.label }));
      const liveIds = new Set(live.map((item) => item.event.id));
      const mine: Item[] = all
        .filter((e) => (rsvps[e.id] === "going" || rsvps[e.id] === "waitlist") && !liveIds.has(e.id))
        .map((event) => ({ event, seriesLabel: null }));
      const featured: Item[] = groupEventSeries(
        all.filter((e) => e.status === "published" && (!rsvps[e.id] || rsvps[e.id] === "cancelled") && !liveIds.has(e.id)),
        "upcoming",
      )
        .slice(0, 3)
        .map((item) => ({ event: item.event, seriesLabel: item.label }));
      return { live, mine, featured, rsvps };
    },
  });
  if (!q.data) return null;
  const { live, mine, featured, rsvps } = q.data;
  if (!live.length && !mine.length && !featured.length) return null;
  return (
    <>
      {mine.length > 0 && (
        <section aria-labelledby="home-events-mine-heading" className="flex flex-col gap-5">
          <h2 id="home-events-mine-heading" className="section-label">My next events</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((item) => <EventCard key={item.event.id} event={item.event} seriesLabel={item.seriesLabel} rsvp={rsvps[item.event.id]} />)}
          </div>
        </section>
      )}
      {live.map((item) => (
        <section key={`live-${item.event.id}`} aria-labelledby="home-events-live-heading" className="flex flex-col gap-5">
          <h2 id="home-events-live-heading" className="live-section-label">
            <span className="live-dot" aria-hidden />
            Happening now
          </h2>
          <FeaturedEvent event={item.event} rsvp={rsvps[item.event.id]} />
        </section>
      ))}
      {featured.length > 0 && (
        <section aria-labelledby="home-events-featured-heading" className="flex flex-col gap-5">
          <h2 id="home-events-featured-heading" className="section-label">Featured events</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((item) => <EventCard key={item.event.id} event={item.event} seriesLabel={item.seriesLabel} rsvp={rsvps[item.event.id]} />)}
          </div>
        </section>
      )}
    </>
  );
}
