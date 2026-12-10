import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, CalendarDays, Bookmark, Coins, Gift, Heart, Home, LogOut, Menu, ShieldCheck, Sparkles, User, Users } from "lucide-react";

import { AppLoading } from "@/components/oka/app-loading";
import { Wordmark } from "@/components/oka/wordmark";
import { Button } from "@/components/ui/button";
import { MemberAvatar } from "@/components/oka/profile-sections";
import { resolvePhotoUrl, useProfile } from "@/hooks/use-profile";
import { useIsStaff } from "@/hooks/use-is-admin";
import { supabase } from "@/integrations/supabase/client";
import { useClaimInvite } from "@/lib/affiliates";
import { PODS_UI_ENABLED } from "@/lib/pods/flags";
import { cn } from "@/lib/utils";
import { CreditPill, ProfileCompletionBanner } from "@/components/oka/credit-pill";
import { InviteFriendCta } from "@/components/oka/invite-friend";
import { NotificationsBell } from "@/components/oka/notifications-bell";
import { useMemberAccess } from "@/hooks/use-member-access";
import { MemberAccessGate } from "@/components/oka/member-access-gate";
import { SupportOkaDialog } from "@/components/oka/support-oka-dialog";
import { useMembership } from "@/hooks/use-membership";
import { hasPaidMembership, isPaymentExempt } from "@/lib/membership";
import { showSupportOffer } from "@/lib/onboarding-rules";
import { syncProfileTimezone } from "@/lib/profile-timezone";

const SUPPORT_EMAIL = "daniel@zoe.garden";

const BASE_NAV = [
  { to: "/home", label: "Home", icon: Heart },
  { to: "/events", label: "Events", icon: CalendarDays },
  { to: "/directory", label: "Members", icon: Users },
  { to: "/skills", label: "Skills", icon: Sparkles },
  { to: "/houses", label: "Houses", icon: Home },
  { to: "/collections", label: "Collections", icon: Bookmark },
  { to: "/open-accounting", label: "Open Accounting", icon: BookOpen },
  { to: "/profile", label: "My Profile", icon: User },
  { to: "/credits", label: "Credits", icon: Coins },
  { to: "/earnings", label: "My Earnings", icon: Gift },
] as const;

type NavItem = (typeof BASE_NAV)[number] | { readonly to: "/pods"; readonly label: "Pods"; readonly icon: typeof Users };

const NAV_ITEMS: readonly NavItem[] = PODS_UI_ENABLED
  ? [BASE_NAV[0], BASE_NAV[1], { to: "/pods", label: "Pods", icon: Users }, ...BASE_NAV.slice(2)]
  : BASE_NAV;

/** Desktop bar runs through Open Accounting (Pods inserts after Events when flagged). */
const PRIMARY_COUNT = PODS_UI_ENABLED ? 8 : 7;
const PRIMARY_ITEMS = NAV_ITEMS.slice(0, PRIMARY_COUNT);
const ACCOUNT_MENU_START = PRIMARY_COUNT;
/** Mobile bottom bar matches handoff: Home, Events, Homes, Members, Skills. */
const MOBILE_TAB_ITEMS = [
  { to: "/home", label: "Home" },
  { to: "/events", label: "Events" },
  { to: "/houses", label: "Homes" },
  { to: "/directory", label: "Members" },
  { to: "/skills", label: "Skills" },
  { to: "/open-accounting", label: "Accounting" },
] as const;

type AccountMenuItem =
  | NavItem
  | { readonly to: "/admin"; readonly label: string; readonly icon: typeof ShieldCheck };

/** Avatar menu shared by the desktop and mobile headers. */
function AccountMenu({
  photo,
  name,
  items,
  onSignOut,
}: {
  photo: string | null;
  name: string | null | undefined;
  items: readonly AccountMenuItem[];
  onSignOut: () => void;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = () => ref.current?.removeAttribute("open");
    const onPointer = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  const closeMenu = () => ref.current?.removeAttribute("open");
  return (
    <details ref={ref} className="group relative">
      <Button asChild variant="secondary" size="icon" className="rounded-full">
        <summary aria-label="Open account menu" className="list-none [&::-webkit-details-marker]:hidden">
          {photo ? (
            <MemberAvatar src={photo} name={name} className="size-9" />
          ) : (
            <span className="font-serif text-lg">{name?.trim().charAt(0).toUpperCase() || <Menu className="size-4" />}</span>
          )}
        </summary>
      </Button>
      <div className="absolute right-0 top-12 z-50 hidden w-56 rounded-2xl border border-border bg-popover p-2 text-popover-foreground shadow-card group-open:block">
        <p className="px-3 py-2 text-sm text-muted-foreground">{name ?? "Your Oka"}</p>
        <div className="my-1 h-px bg-border" />
        {items.map((item) => (
          <Link key={item.to} to={item.to} onClick={closeMenu} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-accent">
            <item.icon className="size-4 text-primary" strokeWidth={1.5} />{item.label}
          </Link>
        ))}
        <div className="my-1 h-px bg-border" />
        <Button variant="ghost" className="w-full justify-start rounded-xl px-3" onClick={() => { closeMenu(); onSignOut(); }}><LogOut className="text-primary" strokeWidth={1.5} />Sign out</Button>
      </div>
    </details>
  );
}

/** Desktop left sidebar, mobile bottom tab bar. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const access = useMemberAccess(pathname);
  const { data: profile, isLoading } = useProfile();
  useClaimInvite(Boolean(profile));
  const { data: isAdmin } = useIsStaff();
  const membership = useMembership(profile?.id);
  const [supportOpen, setSupportOpen] = useState(false);
  // Remember the member's device timezone so time-change emails can show "Your time".
  useEffect(() => {
    if (!profile?.id) return;
    void syncProfileTimezone({
      userId: profile.id,
      stored: (profile as { timezone?: string | null }).timezone ?? null,
    });
  }, [profile]);
  // Existing unpaid members get the same payment/trial offer as new ones, on each app entry.
  useEffect(() => {
    if (!profile || isAdmin !== false || membership.isPending || membership.isError) return;
    if (showSupportOffer(hasPaidMembership(membership.data), isPaymentExempt(profile, isAdmin), profile.trial_started_at) && !profile.trial_ends_at) setSupportOpen(true);
  }, [profile, isAdmin, membership.isPending, membership.isError, membership.data]);
  const photoQuery = useQuery({
    queryKey: ["profile-photo", profile?.photo_url ?? null],
    queryFn: () => resolvePhotoUrl(profile?.photo_url ?? null),
    enabled: Boolean(profile?.photo_url),
    staleTime: 60_000,
  });
  const photo = photoQuery.data ?? null;
  const unreadQuery = useQuery({
    queryKey: ["appreciation-unread", profile?.id ?? null],
    queryFn: async () => {
      if (!profile) return 0;
      const { count, error } = await supabase.from("appreciation_letters").select("id", { count: "exact", head: true }).eq("recipient_id", profile.id).is("read_at", null);
      if (error) throw error;
      return count ?? 0;
    },
    enabled: Boolean(profile),
    staleTime: 2 * 60_000,
    refetchOnWindowFocus: false,
  });
  const unreadCount = unreadQuery.data ?? 0;
  const { data: suspended } = useQuery({
    queryKey: ["my-suspension", profile?.id ?? null],
    queryFn: async () => {
      if (!profile) return false;
      const { data } = await supabase.from("member_suspensions").select("user_id").eq("user_id", profile.id).maybeSingle();
      return Boolean(data);
    },
    enabled: Boolean(profile),
    staleTime: 2 * 60_000,
    refetchOnWindowFocus: false,
  });
  const items = [
    ...NAV_ITEMS,
    ...(isAdmin ? [{ to: "/admin" as const, label: "Admin", icon: ShieldCheck }] : []),
  ];

  // Anyone who hasn't finished the welcome steps is taken back to them.
  useEffect(() => {
    if (!isLoading && profile && !profile.onboarded_at && access.fullAccess) {
      navigate({ to: "/onboarding", replace: true });
      return;
    }
    if (!isLoading && profile && profile.onboarded_at && !profile.arrival_completed_at && access.fullAccess) {
      navigate({ to: "/arrival", replace: true });
    }
  }, [isLoading, profile, navigate, access.fullAccess]);

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/", replace: true });
  }

  if (suspended) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-md rounded-2xl border border-border bg-card p-10 text-center shadow-soft">
          <Wordmark />
          <p className="section-label mt-8">Account suspended</p>
          <h1 className="mt-3 text-3xl text-foreground">Your account is on pause</h1>
          <p className="mt-4 text-muted-foreground">Your access to Oka has been suspended. If you think this is a mistake or want to talk about it, please write to us.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild className="rounded-full px-6"><a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("My Oka account is suspended")}`}>Contact us</a></Button>
            <Button variant="outline" className="rounded-full px-6" onClick={handleSignOut}><LogOut className="size-4" strokeWidth={1.5} /> Sign out</Button>
          </div>
        </div>
      </div>
    );
  }

  // Do not mount the child Outlet (or its data queries) until membership is resolved.
  if (access.isLoading) {
    return <AppLoading />;
  }
  if (access.isError) {
    return <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background px-6"><p className="text-muted-foreground" role="alert">We couldn’t check your access. Please try again.</p><Button className="rounded-full" onClick={access.retry}>Try again</Button><Button variant="ghost" onClick={handleSignOut}>Sign out</Button></div>;
  }
  if (!access.allowed) return <MemberAccessGate onSignOut={handleSignOut} />;

  return (
    <div className="min-h-screen bg-canvas p-0 lg:p-3">
      <div className="min-h-screen bg-background lg:min-h-[calc(100vh-1.5rem)] lg:rounded-2xl lg:border lg:border-border">
      <header className="sticky top-0 z-30 hidden flex-wrap items-center gap-x-4 gap-y-3 border-b border-border bg-background/95 px-6 py-5 backdrop-blur lg:flex xl:gap-x-5 xl:px-8 2xl:gap-x-8">
        <Link to="/home" aria-label="Oka home" className="shrink-0"><Wordmark /></Link>
        <nav className="flex shrink-0 items-center gap-3 xl:gap-5 2xl:gap-8">
          {PRIMARY_ITEMS.filter((item) => isAdmin || item.to !== "/directory").map((item) => {
            const active = pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "inline-flex items-center gap-2 whitespace-nowrap text-sm transition-colors",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active && <span className="size-1.5 shrink-0 rounded-full bg-golden" aria-hidden />}
                <span className="relative">
                  {item.label}
                  {item.to === "/home" && unreadCount > 0 && <span className="absolute -right-2.5 -top-1 size-1.5 rounded-full bg-primary" aria-label={`${unreadCount} unread appreciation letters`} />}
                </span>
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-2 xl:gap-3">
          {profile?.profile_completed !== true && <InviteFriendCta compactOnLaptop />}
          <CreditPill />
          <NotificationsBell userId={profile?.id} />
          <AccountMenu photo={photo} name={profile?.display_name} items={items.slice(ACCOUNT_MENU_START)} onSignOut={handleSignOut} />
        </div>
      </header>

      <header className={cn("flex items-center justify-between border-b border-border px-6 py-4 lg:hidden", pathname === "/home" && "hidden")}>
        <Link to="/home" aria-label="Oka home"><Wordmark className="h-[22px]" /></Link>
        <div className="flex items-center gap-2">
          {profile?.profile_completed !== true && <InviteFriendCta className="h-6 gap-1 px-2 text-[10px] leading-none sm:px-2.5" />}
          <NotificationsBell userId={profile?.id} />
          <AccountMenu photo={photo} name={profile?.display_name} items={items.slice(ACCOUNT_MENU_START)} onSignOut={handleSignOut} />
        </div>
      </header>

      <ProfileCompletionBanner />

      <main className="pb-28">{children}</main>
      <SupportOkaDialog
        open={supportOpen}
        trialStartedAt={profile?.trial_started_at ?? null}
        onProceed={() => {
          setSupportOpen(false);
          queryClient.invalidateQueries({ queryKey: ["profile"] });
          queryClient.invalidateQueries({ queryKey: ["membership"] });
          if (pathname !== "/home") void navigate({ to: "/home", replace: true });
        }}
      />

      <nav aria-label="Mobile navigation" className={cn("fixed inset-x-0 bottom-0 z-10 grid bg-card", isAdmin ? "grid-cols-6" : "grid-cols-5", " px-2 pb-[22px] pt-1.5 lg:hidden")}>
        {MOBILE_TAB_ITEMS.filter((item) => isAdmin || item.to !== "/directory").map((item) => {
          const active = pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 text-[11px] whitespace-nowrap transition-colors",
                active ? "font-semibold text-brown" : "text-muted-foreground",
              )}
            >
              <span className={cn("size-1.5 rounded-full", active ? "bg-golden" : "bg-transparent")} aria-hidden />
              <span className="relative">
                {item.label}
                {item.to === "/home" && unreadCount > 0 && (
                  <span
                    className="absolute -right-3 -top-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.55rem] leading-4 text-primary-foreground"
                    aria-label={`${unreadCount} unread appreciation letters`}
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </span>
            </Link>
          );
        })}
      </nav>
      </div>
    </div>
  );
}
