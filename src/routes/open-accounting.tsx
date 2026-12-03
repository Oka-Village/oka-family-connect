import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, Receipt, Sparkles, UsersRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { AppLoading } from "@/components/oka/app-loading";
import { AppShell } from "@/components/oka/app-shell";
import { OpenAccountingBooks } from "@/components/oka/open-accounting-books";
import { OpenAccountingEventPoints } from "@/components/oka/open-accounting-event-points";
import { OpenAccountingExpenses } from "@/components/oka/open-accounting-expenses";
import { OpenAccountingPod } from "@/components/oka/open-accounting-pod";
import { Wordmark } from "@/components/oka/wordmark";
import { Button } from "@/components/ui/button";
import { useRoles } from "@/hooks/use-is-admin";
import { supabase } from "@/integrations/supabase/client";
import { PRODUCTION_ORIGIN } from "@/lib/affiliate-share";
import { signInWithGoogle } from "@/lib/google-sign-in";
import { saveReturnTo } from "@/lib/join-link";
import { beginSignupFlow } from "@/lib/signup-flow.functions";
import { cn } from "@/lib/utils";

const TABS = ["books", "pod", "event-points", "expenses"] as const;
type Tab = (typeof TABS)[number];

const OG_IMAGE = `${PRODUCTION_ORIGIN}/og/open-accounting-sage.jpg`;
const OG_URL = `${PRODUCTION_ORIGIN}/open-accounting`;
const OG_DESCRIPTION = "See how Oka grows, creates value, and shares its prosperity.";

export const Route = createFileRoute("/open-accounting")({
  validateSearch: z.object({ tab: z.enum(TABS).optional().catch(undefined) }),
  head: () => ({
    meta: [
      { title: "Open Accounting — Oka" },
      { name: "description", content: OG_DESCRIPTION },
      { property: "og:title", content: "Open Accounting — Oka" },
      { property: "og:description", content: OG_DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: OG_URL },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:type", content: "image/jpeg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Open Accounting — Oka" },
      { name: "twitter:description", content: OG_DESCRIPTION },
      { name: "twitter:image", content: OG_IMAGE },
    ],
  }),
  component: OpenAccountingRoute,
});

function OpenAccountingRoute() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(!!session);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (signedIn === null) return <AppLoading />;

  if (!signedIn) return <OpenAccountingTeaser />;

  return (
    <AppShell>
      <OpenAccountingMemberPage />
    </AppShell>
  );
}

function OpenAccountingTeaser() {
  const beginSignup = useServerFn(beginSignupFlow);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signIn() {
    setError(null);
    setBusy(true);
    saveReturnTo("/open-accounting");
    try {
      await beginSignup();
      await signInWithGoogle(window.location.origin);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Google sign-in could not be opened. Please try again.");
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-[1180px] items-center justify-between px-6 py-8">
        <Link to="/" aria-label="Oka home"><Wordmark className="h-7" /></Link>
        <p className="section-label hidden sm:block">One World Family</p>
      </header>

      <article className="mx-auto max-w-[680px] px-6 pb-20">
        <p className="section-label">One World Family</p>
        <h1 className="mt-5 font-serif text-4xl leading-tight text-foreground sm:text-5xl">Open Accounting</h1>
        <p className="mt-6 text-base leading-relaxed text-muted-foreground">
          See how our community grows, creates value, and shares its prosperity. Books are for members — sign in to open them.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button className="rounded-full px-8" disabled={busy} onClick={() => void signIn()}>
            {busy ? "Opening…" : "Sign in to view Books"}
          </Button>
          <Button asChild variant="outline" className="rounded-full px-8">
            <Link to="/">Back to Oka</Link>
          </Button>
        </div>
        {error && <p className="mt-4 text-sm text-destructive" role="alert">{error}</p>}
      </article>
    </main>
  );
}

function OpenAccountingMemberPage() {
  const { data: roles, isLoading: rolesLoading } = useRoles();
  const { tab } = Route.useSearch();
  const navigate = useNavigate({ from: "/open-accounting" });

  if (rolesLoading) return null;

  const isAdmin = Boolean(roles?.isAdmin);
  const tabs: { id: Tab; label: string; icon: typeof BookOpen }[] = [
    { id: "books", label: "Books", icon: BookOpen },
    ...(isAdmin
      ? [
          { id: "pod" as const, label: "Pod", icon: UsersRound },
          { id: "event-points" as const, label: "Event points", icon: Sparkles },
          { id: "expenses" as const, label: "Expenses", icon: Receipt },
        ]
      : []),
  ];
  const active: Tab =
    tab === "pod" && isAdmin
      ? "pod"
      : tab === "expenses" && isAdmin
        ? "expenses"
        : tab === "event-points" && isAdmin
          ? "event-points"
          : "books";
  const [stickyTop, setStickyTop] = useState(0);
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const header = document.querySelector("header.sticky") ?? document.createElement("header");
    const update = () => {
      const h = header.getBoundingClientRect().height;
      const t = tabsRef.current?.getBoundingClientRect().height ?? 0;
      setStickyTop(h);
      document.documentElement.style.setProperty("--oa-tabs-top", `${h}px`);
      document.documentElement.style.setProperty("--oa-sticky-offset", `${h + t}px`);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(header);
    if (tabsRef.current) ro.observe(tabsRef.current);
    return () => ro.disconnect();
  }, []);
  const selectTab = (id: Tab) => {
    navigate({ search: { tab: id }, replace: true });
    const el = tabsRef.current;
    if (el && el.getBoundingClientRect().top <= stickyTop + 1) {
      const spacer = el.parentElement?.querySelector<HTMLElement>("[data-tabs-anchor]");
      if (spacer) window.scrollTo({ top: spacer.getBoundingClientRect().top + window.scrollY - stickyTop });
    }
  };
  const panelLabel =
    active === "books" ? "Books" : active === "pod" ? "Pod" : active === "event-points" ? "Event points" : "Expenses";

  return (
    <div className="mx-auto max-w-7xl px-6 py-10 lg:py-16">
      <p className="section-label">One World Family</p>
      <h1 className="mt-3 text-4xl text-foreground">Open Accounting</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        See how our community grows, creates value, and shares its prosperity.
      </p>

      <div data-tabs-anchor className="mt-8" />
      <div
        ref={tabsRef}
        style={{ top: stickyTop }}
        className="sticky z-20 -mx-6 flex flex-wrap gap-2 border-b border-border bg-background/95 px-6 py-3 backdrop-blur"
        role="tablist"
        aria-label="Open Accounting sections"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active === t.id}
            onClick={() => selectTab(t.id)}
            className={cn(
              "flex items-center gap-2 rounded-full border px-4 py-2 text-sm",
              active === t.id ? "border-transparent bg-secondary text-secondary-foreground" : "border-border text-muted-foreground",
            )}
          >
            <t.icon className="size-4 text-primary" strokeWidth={1.5} /> {t.label}
          </button>
        ))}
        <div id="oa-sticky-extra" className="basis-full empty:hidden" />
      </div>

      <div className="mt-10" role="tabpanel" aria-label={panelLabel}>
        {active === "books" && <OpenAccountingBooks />}
        {active === "pod" && isAdmin && <OpenAccountingPod />}
        {active === "event-points" && isAdmin && <OpenAccountingEventPoints />}
        {active === "expenses" && isAdmin && <OpenAccountingExpenses />}
      </div>
    </div>
  );
}
