import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, Check, Copy, Gift, Home, Sparkles, X, type LucideIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useProfile } from "@/hooks/use-profile";
import { useRoles } from "@/hooks/use-is-admin";
import { useMembership } from "@/hooks/use-membership";
import { hasPaidMembership } from "@/lib/membership";
import { inviteUrl } from "@/lib/affiliate-share";
import { claimEventInvite, peekEventJoinSlug, pickInviteCard } from "@/lib/event-invite";
import { formatEventDate } from "@/lib/events";
import { yourStartCoreDone, type OkaProfile } from "@/lib/profile";
import { WELCOME_TALK_URL } from "@/lib/welcome-email";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

const YOUR_START_DISMISS_KEY = "oka_your_start_dismissed";

function readYourStartDismissed() {
  try {
    return localStorage.getItem(YOUR_START_DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function writeYourStartDismissed() {
  try {
    localStorage.setItem(YOUR_START_DISMISS_KEY, "1");
  } catch {
    /* private mode */
  }
}

async function hasRow(table: "skills" | "houses", uid: string) {
  const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true }).eq("owner_id", uid);
  if (error) throw error;
  return (count ?? 0) > 0;
}

/** Founding nudge + event invite card — same conditions as the former welcome hub. */
export function HomeForYouToday() {
  const uid = useProfile().data?.id;
  const profile = useProfile();
  const roles = useRoles();
  const membership = useMembership(profile.data?.id);
  const qc = useQueryClient();
  const claimed = useRef(false);

  useEffect(() => {
    if (!uid || claimed.current) return;
    const slug = peekEventJoinSlug();
    if (!slug) return;
    claimed.current = true;
    void claimEventInvite(slug, uid)
      .then(() => {
        void qc.invalidateQueries({ queryKey: ["event-invite-card", uid] });
      })
      .catch(() => {
        /* one attempt per visit */
      });
  }, [uid, qc]);

  const invite = useQuery({
    queryKey: ["event-invite-card", uid],
    enabled: Boolean(uid),
    queryFn: async () => {
      if (!uid) return null;
      const { data: visits, error } = await supabase
        .from("event_link_visits")
        .select("event_id,created_at")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) return null;
      if (!visits?.length) return null;
      const { data: events, error: eventError } = await supabase
        .from("events")
        .select("id,title,starts_at,ends_at,timezone,status")
        .in(
          "id",
          visits.map((visit) => visit.event_id),
        );
      if (eventError) throw eventError;
      return pickInviteCard(visits, events ?? []);
    },
  });

  const showFounding = membership.isSuccess && !hasPaidMembership(membership.data) && roles.data?.isStaff !== true;
  if (!showFounding && !invite.data) return null;

  return (
    <section>
      <p className="section-label">For you today</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {showFounding && (
          <article className="surface-card p-6">
            <p className="section-label">Founding membership</p>
            <h2 className="mt-2 font-serif text-2xl text-foreground">Support Oka&apos;s chosen family</h2>
            <p className="mt-2 text-sm text-muted-foreground">$29 per month, or $250 once for lifetime membership.</p>
            <Button asChild className="mt-5 rounded-full bg-sage text-cream hover:bg-sage/90">
              <Link to="/membership" search={{ session_id: undefined, kind: undefined }}>
                See membership plans
              </Link>
            </Button>
          </article>
        )}
        {invite.data && (
          <article className="surface-card p-6">
            <p className="section-label">You&apos;re invited</p>
            <h2 className="mt-2 font-serif text-2xl text-foreground">{invite.data.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{formatEventDate(invite.data.starts_at, invite.data.timezone)}</p>
            <p className="mt-3 text-foreground">You&apos;re invited to this event.</p>
            <Button asChild className="mt-5 rounded-full bg-sage text-cream hover:bg-sage/90">
              <Link to="/events/$eventId" params={{ eventId: invite.data.id }}>
                See the event
              </Link>
            </Button>
          </article>
        )}
      </div>
    </section>
  );
}

function StartPill({ done, label, to }: { done: boolean; label: string; to: "/profile" | "/events" }) {
  return (
    <Link
      to={to}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm transition-colors",
        done ? "bg-sage text-cream" : "border border-border bg-card text-foreground hover:bg-card/80",
      )}
    >
      {done ? <Check className="size-3.5 shrink-0" strokeWidth={2} /> : null}
      {label}
    </Link>
  );
}

/** Soft line illustration for the Your start card (person, tree, suns). */
function YourStartIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={cn("shrink-0", className)} aria-hidden="true">
      <circle cx="78" cy="28" r="14" fill="var(--golden-tint)" />
      <circle cx="98" cy="42" r="9" fill="var(--sage-light)" stroke="var(--sage)" strokeWidth="1.2" />
      <path
        d="M38 98c0-22 12-38 28-38 8 0 14 4 18 10"
        fill="none"
        stroke="var(--sage)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M52 58c-2-18 10-28 22-22 4 14-2 28-12 34-4 2-8 0-10-12z" fill="var(--sage)" opacity="0.85" />
      <path d="M58 70c2-10 14-14 20-6-8 10-16 12-20 6z" fill="var(--sage-deep)" opacity="0.35" />
      <circle cx="44" cy="72" r="10" fill="var(--terracotta-light)" />
      <path d="M28 102c4-18 12-26 22-26s16 8 20 26" fill="var(--terracotta)" opacity="0.9" />
      <path d="M40 70c2-8 12-10 16-2" fill="none" stroke="var(--brown)" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M36 102v-8 M56 102v-6" fill="none" stroke="var(--sand)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Gentle start panel — parent owns dismiss/visibility. */
function HomeYourStartPanel({ profile, onDismiss }: { profile: OkaProfile; onDismiss: () => void }) {
  const uid = profile.id;
  const rsvp = useQuery({
    queryKey: ["your-start-rsvp", uid],
    enabled: Boolean(uid),
    queryFn: async () => {
      const { count, error } = await supabase
        .from("event_rsvps")
        .select("id", { count: "exact", head: true })
        .eq("user_id", uid);
      if (error) throw error;
      return (count ?? 0) > 0;
    },
  });

  const photoDone = Boolean(profile.photo_url?.trim());
  const seekAndGiveDone =
    (profile.intentions?.length ?? 0) > 0 &&
    Boolean(profile.gift_excited_to_give?.trim() || profile.gift_loved_gestures?.trim());
  const eventDone = rsvp.data === true;

  const pills = (
    <div className="flex flex-wrap gap-2">
      <StartPill done={photoDone} label="Add your photo" to="/profile" />
      <StartPill done={seekAndGiveDone} label="What you seek and give" to="/profile" />
      <StartPill done={eventDone} label="Your first event" to="/events" />
      <a
        href={WELCOME_TALK_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center rounded-full border border-border bg-card px-3.5 py-2 text-sm text-foreground hover:bg-card/80"
      >
        A welcome talk · optional
      </a>
    </div>
  );

  const actions = (
    <div className="flex w-full flex-col gap-3 md:w-auto md:min-w-[11.5rem] md:shrink-0">
      <Button asChild className="h-11 w-full rounded-full bg-sage text-cream hover:bg-sage/90">
        <Link to="/profile">Complete my profile</Link>
      </Button>
      <Button asChild variant="outline" className="h-11 w-full rounded-full border-sage text-sage hover:bg-sage-light/60 hover:text-sage">
        <a href={WELCOME_TALK_URL} target="_blank" rel="noopener noreferrer">
          Book a welcome talk
        </a>
      </Button>
      <p className="text-center text-xs text-muted-foreground md:text-left">You can also find this on your profile.</p>
    </div>
  );

  return (
    <section className="relative overflow-hidden rounded-3xl border border-terracotta/40 bg-sage-light p-5 md:p-7">
      <button
        type="button"
        aria-label="Dismiss your start"
        onClick={onDismiss}
        className="absolute right-3 top-3 z-10 flex size-9 items-center justify-center rounded-full text-sage-ink/70 hover:bg-card/60 hover:text-sage-ink md:right-4 md:top-4"
      >
        <X className="size-4" strokeWidth={1.5} />
      </button>

      {/* Mobile: stacked */}
      <div className="flex flex-col gap-5 pr-8 md:hidden">
        <div>
          <h2 className="font-serif text-2xl leading-tight text-foreground">
            Your start{" "}
            <span className="block text-base italic text-sage sm:inline sm:text-lg">no rush, any order</span>
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            A fuller profile helps people find you, and helps us point you to what fits.
          </p>
        </div>
        {pills}
        {actions}
      </div>

      {/* Desktop: illustration | copy+pills | CTAs */}
      <div className="hidden items-center gap-6 pr-8 md:flex lg:gap-8">
        <YourStartIllustration className="size-[7.5rem] lg:size-[8.5rem]" />
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-3xl leading-tight text-foreground">
            Your start <span className="text-lg italic text-sage">no rush, any order</span>
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            A fuller profile helps people find you, and helps us point you to what fits.
          </p>
          <div className="mt-5">{pills}</div>
        </div>
        {actions}
      </div>
    </section>
  );
}

/** Shows Your start while relevant; otherwise the contribution checklist. */
export function HomeBeginSection() {
  const profile = useProfile().data;
  const [dismissed, setDismissed] = useState(readYourStartDismissed);

  const showYourStart = Boolean(profile) && !dismissed && !yourStartCoreDone(profile);
  if (showYourStart && profile) {
    return (
      <HomeYourStartPanel
        profile={profile}
        onDismiss={() => {
          writeYourStartDismissed();
          setDismissed(true);
        }}
      />
    );
  }
  return <HomeWaysToBegin />;
}

/** Checklist of first contributions, with invite link copy when available. */
export function HomeWaysToBegin() {
  const uid = useProfile().data?.id;
  const progress = useQuery({
    queryKey: ["welcome-checklist", uid],
    enabled: Boolean(uid),
    queryFn: async () => {
      if (!uid) throw new Error("Sign in to see your checklist.");
      const id = uid;
      const [skill, house, events, aff, stats] = await Promise.all([
        hasRow("skills", id),
        hasRow("houses", id),
        supabase.from("events").select("id", { count: "exact", head: true }).eq("created_by", id),
        supabase.from("affiliates").select("invite_code").eq("user_id", id).maybeSingle(),
        supabase.rpc("affiliate_referral_stats", {}),
      ]);
      return {
        skill,
        house,
        event: (events.count ?? 0) > 0,
        inviteCode: aff.data?.invite_code ?? null,
        invited: !stats.error && Array.isArray(stats.data) && stats.data.length > 0,
      };
    },
  });
  const p = progress.data;
  const link = p?.inviteCode ? inviteUrl(p.inviteCode) : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Invite link copied");
    } catch {
      toast.error("Couldn't copy — select the link and copy it by hand.");
    }
  }

  return (
    <section>
      <p className="section-label">Four small ways to begin</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Item to="/skills/new" icon={Sparkles} title="Add a skill" hint="Something you'd love to share." done={p?.skill} />
        <Item to="/houses/new" icon={Home} title="Add your home" hint="A door you could open to family." done={p?.house} />
        <Item to="/events/new" icon={CalendarPlus} title="Add an event" hint="A gathering, a walk, a circle." done={p?.event} />
        <Item to="/earnings" icon={Gift} title="Invite a friend" hint="Bring someone you'd trust with your home." done={p?.invited}>
          {!p?.invited && link ? (
            <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-full bg-secondary px-3 py-1.5 text-xs text-secondary-foreground">{link}</code>
              <Button size="sm" variant="outline" className="rounded-full" onClick={() => void copy()}>
                <Copy className="size-4 text-sage" strokeWidth={1.5} />
                Copy
              </Button>
            </div>
          ) : null}
        </Item>
      </div>
    </section>
  );
}

function Item({
  to,
  icon: Icon,
  title,
  hint,
  done,
  children,
}: {
  to: "/skills/new" | "/houses/new" | "/events/new" | "/earnings";
  icon: LucideIcon;
  title: string;
  hint: string;
  done?: boolean | undefined;
  children?: ReactNode;
}) {
  return (
    <div className="surface-card flex min-h-[76px] min-w-0 flex-col justify-center rounded-2xl px-4 py-3 sm:rounded-full">
      <div className="flex items-center gap-3">
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${done ? "bg-sage text-cream" : "bg-sage-light text-sage-ink"}`}>
          {done ? <Check className="size-4" strokeWidth={1.5} /> : <Icon className="size-4" strokeWidth={1.5} />}
        </span>
        <div className="min-w-0 flex-1">
          {done ? (
            <>
              <p className="font-medium text-foreground">{title}</p>
              <p className="truncate text-xs text-muted-foreground">Done — thank you.</p>
              <Link to={to} className="mt-1 inline-block text-xs font-medium text-sage hover:underline">
                Add another
              </Link>
            </>
          ) : (
            <>
              <Link to={to} className="font-medium text-foreground hover:text-sage">
                {title}
              </Link>
              <p className="break-words text-xs text-muted-foreground">{hint}</p>
            </>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}
