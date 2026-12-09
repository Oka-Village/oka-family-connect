import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, Check, Clock, Hourglass, Lock, MapPin, Pencil, Users, Video } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useState, type ReactNode } from "react";
import { trackEventRegistration, trackEventView } from "@/lib/meta-pixel";

import { EventPageShell } from "@/components/oka/event-page-shell";
import { EventSignIn } from "@/components/oka/event-sign-in";
import { SeriesLeaveDialog } from "@/components/oka/series-leave-dialog";
import { publicEventsOptions } from "@/lib/public-events.functions";
import { LIVE_WELCOME, LiveNowBadge, RsvpBadge, useEventPhoto } from "@/components/oka/event-card";
import { isEventLive, isEventPast } from "@/lib/event-live";
import { EventTime, ViewerTimezone } from "@/components/oka/event-time";
import { AddToCalendarDropdown } from "@/components/oka/add-to-calendar-dropdown";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCurrentUserId, useIsStaff, useRoles } from "@/hooks/use-is-admin";
import { resolvePhotoUrl } from "@/hooks/use-profile";
import { supabase } from "@/integrations/supabase/client";
import { notifyEventStatus, notifyRsvpConfirmed } from "@/lib/event-notifications.functions";
import { syncProfileTimezone } from "@/lib/profile-timezone";
import { getVideoConfigured } from "@/lib/video.functions";
import { VideoRoom } from "@/components/oka/video-room";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { CopyJoinLink } from "@/components/oka/copy-join-link";
import { canShareEventLink, joinUrl } from "@/lib/join-link";
import { PRODUCTION_ORIGIN } from "@/lib/affiliate-share";
import { eventCallAction } from "@/lib/event-call-entry";
import { canEditEvent } from "@/lib/event-edit";
import { eventMeetingLink } from "@/lib/event-video";
import { meetingPlatformLabel } from "@/lib/event-studio";
import { getHostStudioLink } from "@/lib/event-studio.functions";
import { EventAttendees } from "@/components/oka/event-attendees";
import { ConfirmEventAttendance } from "@/components/oka/confirm-event-attendance";
import { EventReviewLink } from "@/components/oka/event-review-link";
import { AdminEventReviews } from "@/components/oka/admin-event-reviews";
import { EventVideo } from "@/components/oka/event-video";
import { useEnsureInviteCode } from "@/lib/affiliates";
import { ensureEventHostInvite } from "@/lib/affiliate-sharing.functions";
import { addEventWalkInFn } from "@/lib/event-points.functions";
import {
  EVENT_SELECT,
  FORMAT_LABELS,
  TYPE_LABELS,
  formatDuration,
  formatEventDate,
  hostName,
  spotsLeft,
  type EventRow,
} from "@/lib/events";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/events/$eventId")({
  loader: async ({ context, params }) => (await context.queryClient.ensureQueryData(publicEventsOptions)).find((event) => event.id === params.eventId) ?? null,
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.title} — Oka Events` : "Event — Oka";
    const description = loaderData?.description?.slice(0, 180) || "Details, host and RSVP for an Oka family event.";
    const image = loaderData?.photo_url && loaderData.join_slug
      ? `${PRODUCTION_ORIGIN}/og/event/${encodeURIComponent(loaderData.join_slug)}`
      : null;
    return { meta: [
      { title }, { name: "description", content: description },
      { property: "og:title", content: title }, { property: "og:description", content: description },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      ...(image ? [{ property: "og:image", content: image }, { name: "twitter:image", content: image }] : []),
    ] };
  },
  validateSearch: (s: Record<string, unknown>) => z.object({ via: z.enum(["link"]).optional() }).parse({ via: s["via"] === "link" ? "link" : undefined }),
  component: () => <EventPageShell><EventDetail /></EventPageShell>,
});

function scrollToEventRoom() {
  const section = document.getElementById("room");
  if (!section) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  section.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
}

/** Prefer history.back so Events filters + scroll restore; fall back to /events for cold entry. */
function BackToEvents({ className, children }: { className?: string; children: ReactNode }) {
  const router = useRouter();
  const navigate = useNavigate();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (router.history.canGoBack()) router.history.back();
        else void navigate({ to: "/events" });
      }}
    >
      {children}
    </button>
  );
}

function EventDetail() {
  const { eventId } = Route.useParams();
  const { via } = Route.useSearch();
  const publicEvent = Route.useLoaderData();
  const qc = useQueryClient();
  const { data: uid, isPending: userPending } = useCurrentUserId();
  const eventKey = ["event", eventId, uid ?? null];
  const { data: isAdmin } = useIsStaff();
  const { data: roles } = useRoles();
  const fetchVideoCfg = useServerFn(getVideoConfigured);
  const confirmRsvp = useServerFn(notifyRsvpConfirmed);
  const changeStatus = useServerFn(notifyEventStatus);
  const fetchHostStudio = useServerFn(getHostStudioLink);
  const videoCfg = useQuery({ queryKey: ["video-configured"], queryFn: () => fetchVideoCfg(), staleTime: 5 * 60_000, enabled: Boolean(uid) });

  const q = useQuery({
    queryKey: eventKey,
    queryFn: async () => {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError && authError.name !== "AuthSessionMissingError") throw authError;
      const callerId = auth.user?.id;
      if (!callerId) return { event: publicEvent, location: null, rsvp: undefined as string | undefined };
      const [ev, loc, mine] = await Promise.all([
        supabase.from("events").select(EVENT_SELECT).eq("id", eventId).maybeSingle(),
        // RLS returns nothing unless you're confirmed, the host, or an admin.
        supabase.from("event_locations").select("venue_address,video_link,meeting_link,meeting_platform").eq("event_id", eventId).maybeSingle(),
        supabase.from("event_rsvps").select("status").eq("event_id", eventId).eq("user_id", callerId).maybeSingle(),
      ]);
      if (ev.error) throw ev.error;
      if (mine.error) throw mine.error;
      const memberEvent = ev.data as unknown as EventRow | null;
      const event = memberEvent ? { ...memberEvent, host: memberEvent.host ?? publicEvent?.host ?? null } : publicEvent;
      return { event, location: loc.data, rsvp: mine.data?.status };
    },
    enabled: !userPending,
    initialData: !uid && publicEvent ? { event: publicEvent, location: null, rsvp: undefined as string | undefined } : undefined,
  });

  const photo = useQuery({
    queryKey: ["photo", q.data?.event?.host?.photo_url],
    queryFn: () => resolvePhotoUrl(q.data?.event?.host?.photo_url ?? null),
    enabled: !!q.data?.event?.host?.photo_url,
  });

  const cover = useEventPhoto(q.data?.event?.photo_url);

  const myAffiliate = useEnsureInviteCode(uid, q.data?.event?.status === "published");
  const refCode = myAffiliate.data ?? null;
  const fetchHostInvite = useServerFn(ensureEventHostInvite);
  const hostInvite = useMutation({
    mutationFn: () => fetchHostInvite({ data: { eventId } }),
    onError: (error: Error) => toast.error(error.message),
  });

  const [leaveOpen, setLeaveOpen] = useState(false);

  const rsvp = useMutation({
    mutationFn: async (action: "join" | "leave" | "leave-series") => {
      let timezone: string | null = null;
      if (action === "join" && uid) {
        timezone = await syncProfileTimezone({ userId: uid });
      }
      const rpc =
        action === "join" ? "rsvp_event" : action === "leave-series" ? "cancel_series_rsvp" : "cancel_rsvp";
      const { data, error } = await supabase.rpc(rpc, { _event_id: eventId });
      if (error) throw error;
      const status = data as string;
      if (status === "going") {
        await confirmRsvp({ data: { eventId, ...(timezone ? { timezone } : {}) } }).catch(() => undefined);
      }
      return { status, action };
    },
    onSuccess: ({ status, action }) => {
      setLeaveOpen(false);
      if (status === "going" || status === "waitlist") {
        let ref: string | null = null;
        try { ref = sessionStorage.getItem("oka_event_ref"); } catch { /* storage blocked */ }
        if (ref) void import("@/lib/community-alerts.functions").then(({ announceReferralRsvpFn }) => announceReferralRsvpFn({ data: { eventId, code: ref } })).catch(() => undefined);
      }
      const seriesJoin = action === "join" && Boolean(q.data?.event?.series_id);
      toast.success(
        status === "going"
          ? seriesJoin
            ? "You're going to this series — each open date is saved"
            : "You're going — see you there"
          : status === "waitlist"
            ? "It's full, so you're on the waitlist"
            : action === "leave-series"
              ? "You're out of the upcoming dates in this series"
              : "Your RSVP is cancelled",
      );
      if (status === "going" || status === "waitlist") {
        const evRow = q.data?.event;
        if (evRow) {
          trackEventRegistration({
            id: evRow.id,
            join_slug: evRow.join_slug,
            title: evRow.title,
            hostDisplayName: evRow.host?.display_name,
          });
        }
      }
      const applyStatus = (current: { rsvp?: string } | undefined) => (current ? { ...current, rsvp: status } : current);
      qc.setQueryData(eventKey, applyStatus);
      void qc.invalidateQueries({ queryKey: ["event", eventId] }).then(() => {
        qc.setQueryData(eventKey, applyStatus);
      });
      qc.invalidateQueries({ queryKey: ["events"] });
      qc.invalidateQueries({ queryKey: ["my-rsvps"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const requestLeave = () => {
    if (q.data?.event?.series_id) setLeaveOpen(true);
    else rsvp.mutate("leave");
  };

  useEffect(() => {
    const evRow = q.data?.event;
    if (!evRow) return;
    trackEventView({
      id: evRow.id,
      join_slug: evRow.join_slug,
      title: evRow.title,
      hostDisplayName: evRow.host?.display_name,
    });
  }, [q.data?.event?.id]);

  useEffect(() => {
    if (typeof window === "undefined" || window.location.hash !== "#room" || !q.data?.event) return;
    const frame = requestAnimationFrame(() => {
      scrollToEventRoom();
    });
    return () => cancelAnimationFrame(frame);
  }, [q.data?.event?.id]);

  const admin = useMutation({
    mutationFn: (status: "published" | "unpublished" | "rejected" | "cancelled") => changeStatus({ data: { eventId, status } }),
    onSuccess: () => { toast.success("Event updated"); qc.invalidateQueries(); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading) return <p className="px-6 py-16 text-muted-foreground">Loading…</p>;
  const ev = q.data?.event;
  if (!ev) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-4xl text-foreground">This event isn't available</h1>
        <p className="mt-3 text-muted-foreground">It may still be waiting for review, or it has been removed.</p>
        <BackToEvents className="mt-6 inline-block text-primary">Back to events</BackToEvents>
      </div>
    );
  }

  const left = spotsLeft(ev);
  const status = q.data?.rsvp;
  const isManager = ev.host_id === uid || ev.created_by === uid;
  const live = ev.status === "published" && isEventLive(ev);
  const past = isEventPast(ev);
  const canRsvp = ev.status === "published" && !past;
  const duration = formatDuration(ev.starts_at, ev.ends_at);
  const fill = ev.capacity ? Math.min(100, (ev.going_count / ev.capacity) * 100) : 0;
  const LocIcon = ev.format === "virtual" ? Video : MapPin;
  const loc = q.data?.location;
  const meetingLink = eventMeetingLink(loc);
  const platformLabel = meetingPlatformLabel(loc?.meeting_platform);
  const showHostStudio = Boolean((isManager || isAdmin) && loc?.meeting_platform === "riverside" && !past);
  const useRoom = ev.format === "virtual" && videoCfg.data?.configured === true && !past && ev.status !== "cancelled";
  const callAction = eventCallAction({
    via,
    useRoom,
    mayEnter: status === "going" || isManager || Boolean(isAdmin),
    hasExternalLink: Boolean(meetingLink),
  });

  return (
    <div className="mx-auto max-w-5xl px-6 py-10 lg:py-16">
      <BackToEvents className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4 text-primary" strokeWidth={1.5} /> All events
      </BackToEvents>

      {ev.status !== "published" && (
        <div className={cn("mt-6 rounded-2xl px-5 py-3 text-sm", ev.status === "cancelled" ? "bg-destructive/10 text-destructive" : "bg-golden/25 text-foreground")}>
          {ev.status === "cancelled" ? "This event has been cancelled." : ev.status === "unpublished" ? "Approved but unpublished — off the schedule until you publish again." : ev.status === "pending_approval" ? "Awaiting admin review — not yet on the public schedule." : ev.status === "rejected" ? "This proposal was not approved." : `Status: ${ev.status}`}
        </div>
      )}

      {live && (
        <button
          type="button"
          aria-label="Go to event room"
          onClick={scrollToEventRoom}
          className="mt-6 flex w-full flex-wrap items-center gap-3 rounded-2xl border border-terracotta/35 bg-terracotta-tint/80 px-5 py-4 text-left transition-colors hover:border-terracotta/55 hover:bg-terracotta-tint"
        >
          <LiveNowBadge />
          <div className="min-w-0">
            <p className="font-medium text-terracotta-ink">Happening now</p>
            <p className="text-sm text-foreground/80">{LIVE_WELCOME}</p>
          </div>
        </button>
      )}

      {status === "awaiting_reconfirmation" && ev.status === "published" && (
        <div className="mt-6 rounded-2xl bg-golden/25 px-5 py-4 text-sm text-foreground">
          <p>The time for this gathering has changed. Please confirm whether you can still join.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button className="rounded-full" disabled={rsvp.isPending} onClick={() => rsvp.mutate("join")}>Confirm attendance</Button>
            <Button variant="outline" className="rounded-full" disabled={rsvp.isPending} onClick={() => rsvp.mutate("leave")}>Can't make it</Button>
          </div>
        </div>
      )}

      {via === "link" && !isManager && (status === "going" || status === "waitlist") && (
        <div className="mt-6 rounded-2xl bg-secondary px-5 py-3 text-sm text-secondary-foreground">
          {status === "going" ? "You're in — your spot is saved. The call appears below when the room opens." : "This gathering is full, so you're on the waitlist. We'll move you in if a spot opens."}
        </div>
      )}

      {canShareEventLink(Boolean(uid), ev.status) && (
        <section aria-label="Share event" className="mt-6 border-y border-border py-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1 basis-64">
              <p className="section-label">{ev.host_id === uid ? "Share your gathering" : "Share this gathering"}</p>
              {refCode && <p className="mt-2 break-all text-sm text-muted-foreground">{joinUrl(ev.join_slug, refCode)}</p>}
              {myAffiliate.isPending && <p className="mt-2 text-sm text-muted-foreground">Preparing your invitation…</p>}
              {myAffiliate.isError && <p className="mt-2 text-sm text-destructive">Couldn't prepare your invitation.</p>}
              {myAffiliate.isSuccess && !refCode && <p className="mt-2 text-sm text-muted-foreground">Your affiliate link is paused. Please contact the Oka team.</p>}
            </div>
            {myAffiliate.isError ? (
              <Button variant="outline" className="rounded-full" onClick={() => void myAffiliate.refetch()}>Try again</Button>
            ) : (
              <CopyJoinLink slug={ev.join_slug} refCode={refCode} eventId={ev.id} label="Copy my invite link" disabled={!refCode || myAffiliate.isFetching} />
            )}
          </div>
          {isAdmin && ev.host_id && ev.host_id !== uid && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
              <div className="min-w-0 flex-1 basis-64">
                <p className="section-label">Host · {hostName(ev.host)}</p>
                {hostInvite.data && <p className="mt-2 break-all text-sm text-muted-foreground">{joinUrl(ev.join_slug, hostInvite.data)}</p>}
                {hostInvite.isSuccess && !hostInvite.data && <p className="mt-2 text-sm text-muted-foreground">The host's affiliate link is paused.</p>}
              </div>
              {hostInvite.data ? (
                <CopyJoinLink slug={ev.join_slug} refCode={hostInvite.data} label="Copy host's link" />
              ) : (
                <Button variant="outline" className="rounded-full" disabled={hostInvite.isPending || (hostInvite.isSuccess && !hostInvite.data)} onClick={() => hostInvite.mutate()}>
                  {hostInvite.isPending ? "Preparing…" : "Get host's link"}
                </Button>
              )}
            </div>
          )}
        </section>
      )}

      {cover && <img src={cover} alt="" className="mt-8 h-auto w-full rounded-3xl object-contain object-center shadow-soft" />}

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_320px]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-secondary px-3 py-1 text-xs uppercase tracking-widest text-secondary-foreground">{TYPE_LABELS[ev.event_type]}</span>
            <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">{FORMAT_LABELS[ev.format]}</span>
            <RsvpBadge status={status} />
          </div>
          <h1 className="mt-5 text-4xl leading-tight text-foreground lg:text-5xl">{ev.title}</h1>

          <div className="mt-8 grid gap-3 text-foreground sm:grid-cols-2">
            <Detail icon={CalendarDays}>{formatEventDate(ev.starts_at, ev.timezone)}</Detail>
            <Detail icon={Clock}>
              <EventTime start={ev.starts_at} end={ev.ends_at} timezone={ev.timezone} />
            </Detail>
            {duration && <Detail icon={Hourglass}>Duration · {duration}</Detail>}
            <Detail icon={Clock}><ViewerTimezone /></Detail>
          </div>

          <div id="room" className="mt-8 rounded-2xl bg-secondary/50 p-5">
            <p className="section-label">{past ? "Gathering" : ev.format === "virtual" ? (useRoom && !meetingLink ? "Event room" : "Join meeting") : "Location"}</p>
            {meetingLink && (
              <p className="mt-3 flex flex-wrap items-start gap-2 break-all">
                <Video className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.5} />
                <span className="min-w-0">
                  {platformLabel && <span className="mr-2 text-sm text-muted-foreground">{platformLabel}</span>}
                  <a href={meetingLink} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">{meetingLink}</a>
                </span>
              </p>
            )}
            {showHostStudio && (
              <Button
                type="button"
                variant="outline"
                className="mt-3 rounded-full"
                onClick={() => {
                  void (async () => {
                    try {
                      const host = await fetchHostStudio({ data: { eventId: ev.id } });
                      if (!host?.hostLink) return void toast.error("No host studio link is available for this event.");
                      window.open(host.hostLink, "_blank", "noopener,noreferrer");
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "Couldn't open the host studio.");
                    }
                  })();
                }}
              >
                Open host studio
              </Button>
            )}
            {callAction === "room_button" ? (
              <VideoRoom eventId={ev.id} startsAt={ev.starts_at} bypassTiming={!!isAdmin} />
            ) : past ? (
              <p className="mt-3 flex items-center gap-2 text-muted-foreground">
                <Clock className="size-4 text-primary" strokeWidth={1.5} />
                This gathering has ended.
              </p>
            ) : callAction === "locked" ? (
              <p className="mt-3 flex items-center gap-2 text-muted-foreground">
                <Lock className="size-4 text-primary" strokeWidth={1.5} />
                The room is open to confirmed guests once you're going.
              </p>
            ) : loc?.venue_address ? (
              <p className="mt-3 flex items-start gap-2 break-all">
                <LocIcon className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.5} />
                {loc.venue_address}
              </p>
            ) : meetingLink ? null : (
              <p className="mt-3 flex items-center gap-2 text-muted-foreground">
                <Lock className="size-4 text-primary" strokeWidth={1.5} />
                {loc ? "Details coming soon." : "Shared with confirmed guests once you're going."}
              </p>
            )}
          </div>

          <p className="section-label mt-10">About</p>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-foreground">{ev.description || "More details soon."}</p>
          <EventVideo url={ev.video_url} />
          {uid && roles?.isAdmin && <AdminEventReviews key={ev.id} eventId={ev.id} userId={uid} />}
        </div>

        <aside className="grid content-start gap-5">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <p className="section-label">Spots</p>
            {ev.capacity ? (
              <>
                <p className="mt-3 text-3xl text-foreground" style={{ fontFamily: "var(--font-serif)" }}>
                  {left} <span className="text-base text-muted-foreground">of {ev.capacity} left</span>
                </p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-accent">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${fill}%` }} />
                </div>
                {ev.waitlist_count > 0 && <p className="mt-2 text-xs text-muted-foreground">{ev.waitlist_count} on the waitlist</p>}
              </>
            ) : (
              <p className="mt-3 text-muted-foreground">Open to everyone · {ev.going_count} going</p>
            )}

            {canRsvp && (
              !uid ? (
                <div className="mt-6"><EventSignIn label="Sign in / Sign up to RSVP" /></div>
              ) : status === "going" ? (
                <div className="mt-6 grid justify-items-center gap-4">
                  <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground" role="status">
                    <Check className="size-4 text-primary" strokeWidth={1.5} /> You're going
                  </span>
                  <AddToCalendarDropdown event={{
                    id: ev.id, title: ev.title, startsAt: ev.starts_at, endsAt: ev.ends_at,
                    description: ev.description, url: joinUrl(ev.join_slug),
                    location: meetingLink || loc?.venue_address || null,
                  }} />
                  <Button variant="link" className="h-auto whitespace-normal p-0 text-sm text-muted-foreground" disabled={rsvp.isPending} onClick={requestLeave}>
                    {rsvp.isPending ? "Cancelling…" : "Can't make it"}
                  </Button>
                </div>
              ) : status === "waitlist" ? (
                <Button variant="outline" className="mt-6 w-full rounded-full" disabled={rsvp.isPending} onClick={requestLeave}>
                  Leave the waitlist
                </Button>
              ) : status === "awaiting_reconfirmation" ? (
                <p className="mt-6 text-sm text-muted-foreground">Please confirm your attendance above.</p>
              ) : (
                <Button className="mt-6 w-full rounded-full" disabled={rsvp.isPending} onClick={() => rsvp.mutate("join")}>
                  {left === 0 ? "Join the waitlist" : "I'm going"}
                </Button>
              )
            )}
            {past && ev.status === "published" && <p className="mt-6 text-sm text-muted-foreground">This event has passed.</p>}
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <p className="section-label">Host</p>
            {uid ? <Link to={ev.host_id ? "/members/$memberId" : "/directory"} params={{ memberId: ev.host_id ?? "" }} className="mt-4 flex items-center gap-3">
              <Avatar className="size-12">
                {photo.data && <AvatarImage src={photo.data} alt="" />}
                <AvatarFallback className="bg-secondary text-foreground">
                  {hostName(ev.host).slice(0, 1)}
                </AvatarFallback>
              </Avatar>
              <span>
                <span className="block font-medium text-foreground">{hostName(ev.host)}</span>
                <span className="text-sm text-muted-foreground">View profile</span>
              </span>
            </Link> : <div className="mt-4 flex items-center gap-3">
              <Avatar className="size-12">
                {photo.data && <AvatarImage src={photo.data} alt="" />}
                <AvatarFallback className="bg-secondary text-foreground">{hostName(ev.host).slice(0, 1)}</AvatarFallback>
              </Avatar>
              <span className="font-medium text-foreground">{hostName(ev.host)}</span>
            </div>}
          </div>

          {canEditEvent(ev, uid, Boolean(isAdmin)) && (
            <div className="grid gap-2 rounded-2xl bg-accent/60 p-5">
              <p className="section-label">{isAdmin ? "Moderation" : ev.status === "pending_approval" ? "Your proposal" : "Host tools"}</p>
              <Button asChild variant="outline" className="rounded-full">
                <Link to="/events/edit/$eventId" params={{ eventId }}><Pencil className="size-4" strokeWidth={1.5} /> Edit</Link>
              </Button>
              {ev.status === "unpublished" && (
                <Button className="rounded-full" disabled={admin.isPending} onClick={() => admin.mutate("published")}>Publish</Button>
              )}
              {isAdmin && !["published", "cancelled", "unpublished"].includes(ev.status) && (
                <Button className="rounded-full" disabled={admin.isPending} onClick={() => admin.mutate("published")}>Approve & publish</Button>
              )}
              {isAdmin && ev.status === "pending_approval" && (
                <Button variant="outline" className="rounded-full" onClick={() => admin.mutate("rejected")}>Reject</Button>
              )}
              {isAdmin && ev.status === "published" && (
                <Button variant="outline" className="rounded-full" disabled={admin.isPending} onClick={() => confirm("Unpublish this event? Its approval and RSVPs stay saved; the host can edit and publish again.") && admin.mutate("unpublished")}>Unpublish</Button>
              )}
              {isAdmin && ["published", "unpublished"].includes(ev.status) && (
                <Button variant="outline" className="rounded-full text-destructive" onClick={() => confirm("Cancel this event for everyone?") && admin.mutate("cancelled")}>
                  Cancel event
                </Button>
              )}
            </div>
          )}

          {(isManager || isAdmin) && <EventAttendees eventId={ev.id} title={ev.title} />}
          {past && uid && !isManager && status === "going" && (ev.status === "published" || ev.status === "completed") && <ConfirmEventAttendance eventId={ev.id} userId={uid} />}
          {past && uid && !isManager && status === "going" && (ev.status === "published" || ev.status === "completed") && <EventReviewLink eventId={ev.id} userId={uid} />}
          {past && (isManager || isAdmin) && <AttendanceCheckIn eventId={ev.id} />}
        </aside>
      </div>

      <SeriesLeaveDialog
        open={leaveOpen}
        pending={rsvp.isPending}
        onLeaveThisDate={() => rsvp.mutate("leave")}
        onLeaveEveryUpcoming={() => rsvp.mutate("leave-series")}
        onStay={() => setLeaveOpen(false)}
      />
    </div>
  );
}

type AttendeeRow = { user_id: string; attended: boolean; display_name: string | null };

/** Host/admin reported check-in remains separate from participant confirmation. */
function AttendanceCheckIn({ eventId }: { eventId: string }) {
  const qc = useQueryClient();
  const [walkInId, setWalkInId] = useState("");
  const attendees = useQuery({
    queryKey: ["event", eventId, "attendees"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_rsvps")
        .select("user_id,attended,profile:profiles!event_rsvps_user_id_fkey(display_name)")
        .eq("event_id", eventId)
        .eq("status", "going")
        .order("created_at");
      if (error) throw error;
      return (data ?? []).map((row) => ({
        user_id: row.user_id,
        attended: row.attended,
        display_name: (row as unknown as { profile: { display_name: string | null } | null }).profile?.display_name ?? null,
      })) as AttendeeRow[];
    },
  });

  const toggle = useMutation({
    mutationFn: async ({ userId, attended }: { userId: string; attended: boolean }) => {
      const { error } = await supabase.from("event_rsvps").update({ attended }).eq("event_id", eventId).eq("user_id", userId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["event", eventId, "attendees"] }),
    onError: () => toast.error("That didn't save."),
  });

  const walkIn = useMutation({
    mutationFn: (userId: string) => addEventWalkInFn({ data: { eventId, userId } }),
    onSuccess: (row) => {
      setWalkInId("");
      toast.success(`Added ${row.displayName} as a walk-in.`);
      void qc.invalidateQueries({ queryKey: ["event", eventId, "attendees"] });
    },
    onError: (error: Error) => toast.error(error.message || "Couldn't add that walk-in."),
  });

  const rows = attendees.data ?? [];
  if (attendees.isLoading) return null;

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <p className="section-label">Attendance check-in</p>
      <ul className="mt-4 grid gap-2 text-sm">
        {rows.length === 0 && <p className="text-muted-foreground">No one RSVP'd as going.</p>}
        {rows.map((row) => (
          <li key={row.user_id} className="flex items-center justify-between gap-3">
            <span className="text-foreground">{row.display_name ?? "Member"}</span>
            <Button
              type="button"
              size="sm"
              variant={row.attended ? "default" : "outline"}
              className="rounded-full"
              disabled={toggle.isPending}
              onClick={() => toggle.mutate({ userId: row.user_id, attended: !row.attended })}
            >
              {row.attended ? "Attended" : "Mark attended"}
            </Button>
          </li>
        ))}
      </ul>

      <div className="mt-5 border-t border-border pt-4">
        <p className="text-sm font-medium text-foreground">Walk-in</p>
        <p className="mt-1 text-xs text-muted-foreground">Add a member who attended without RSVPing. Use their profile id.</p>
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center"
          onSubmit={(event) => {
            event.preventDefault();
            const id = walkInId.trim();
            if (!id) return;
            walkIn.mutate(id);
          }}
        >
          <Input
            value={walkInId}
            onChange={(event) => setWalkInId(event.target.value)}
            placeholder="Member profile UUID"
            className="rounded-full"
            autoComplete="off"
            spellCheck={false}
          />
          <Button type="submit" size="sm" className="rounded-full shrink-0" disabled={walkIn.isPending || !walkInId.trim()}>
            {walkIn.isPending ? "Adding…" : "Add walk-in"}
          </Button>
        </form>
      </div>
    </div>
  );
}

function Detail({ icon: Icon, children }: { icon: typeof Users; children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 items-start gap-3">
      <Icon className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.5} />
      {children}
    </span>
  );
}
