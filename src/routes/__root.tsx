import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
} from "@tanstack/react-router";
import { LittleMomentFooter } from "@/components/oka/little-moment-footer";
import {
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";
import { MembershipBoundary } from "@/components/oka/membership-boundary";
import { PRODUCTION_ORIGIN } from "@/lib/affiliate-share";
import { META_PIXEL_BASE_SCRIPT, META_PIXEL_ID, trackPageView } from "@/lib/meta-pixel";

const PODS_OG_IMAGE = `${PRODUCTION_ORIGIN}/og/pods.png`;

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

const STALE_CHUNK_RE = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

/** After a new deploy, old hashed chunks disappear; reload once to fetch the fresh build. */
function reloadOnceForStaleChunk(message: string): boolean {
  if (typeof window === "undefined" || !STALE_CHUNK_RE.test(message)) return false;
  const key = "oka:chunk-reload";
  const last = Number(sessionStorage.getItem(key) ?? 0);
  if (Date.now() - last < 10_000) return false;
  sessionStorage.setItem(key, String(Date.now()));
  window.location.reload();
  return true;
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => {
    if (reloadOnceForStaleChunk(error instanceof Error ? error.message : String(error))) return;
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: ({ matches }) => {
    // Pod pages render client-only behind sign-in, so their own head() never reaches
    // link crawlers; serve the Pods share card from the root during SSR instead.
    const isPods = matches.some((m) => m.routeId.startsWith("/_authenticated/pods"));
    const podsMeta = isPods
      ? [
          { title: "Pods — Oka" },
          { property: "og:title", content: "Pods — Oka" },
          { property: "og:description", content: "Three encounters, one small circle. You, two other members and a facilitator — the same people, all three times." },
          { name: "description", content: "Three encounters, one small circle. You, two other members and a facilitator — the same people, all three times." },
          { property: "og:image", content: PODS_OG_IMAGE },
          { property: "og:image:width", content: "1200" },
          { property: "og:image:height", content: "630" },
          { property: "og:image:type", content: "image/png" },
          { property: "og:image:alt", content: "Oka Pods — three encounters, one small circle" },
          { name: "twitter:image", content: PODS_OG_IMAGE },
        ]
      : [];
    return {
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Oka — a global chosen family" },
      {
        name: "description",
        content:
          "Oka is social infrastructure for a global chosen family: home stays and skill sharing exchanged in credits, never money.",
      },
      { name: "author", content: "Oka" },
      { property: "og:title", content: "Oka — a global chosen family" },
      {
        property: "og:description",
        content:
          "Home stays and skill sharing in a credit economy. One credit is one night's stay or one hour of service.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      ...podsMeta,
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,500&family=Inter:wght@300;400;500;600&family=Noto+Sans+JP:wght@400;500&family=Plus+Jakarta+Sans:wght@200;300;600&display=swap",
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
    scripts: [
      { children: META_PIXEL_BASE_SCRIPT },
    ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="overflow-x-clip">
      <head>
        <HeadContent />
        <noscript>
          <img
            height="1"
            width="1"
            style={{ display: "none" }}
            src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
            alt=""
          />
        </noscript>
      </head>
      <body className="overflow-x-clip">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const locationKey = useRouterState({ select: (state) => state.location.href });

  // Single app-wide auth subscriber: keeps router and cache in step with the
  // Supabase session without thrashing on token refreshes.
  useEffect(() => {
    const onPreloadError = (e: Event) => {
      const msg = String((e as Event & { payload?: Error }).payload?.message ?? "Failed to fetch dynamically imported module");
      if (reloadOnceForStaleChunk(msg)) e.preventDefault();
    };
    window.addEventListener("vite:preloadError", onPreloadError);
    return () => window.removeEventListener("vite:preloadError", onPreloadError);
  }, []);

  // Base pixel fires the first PageView. Later client navigations use router lifecycle
  // (more reliable than a pathname useEffect, which can miss or remount-skip).
  useEffect(() => {
    let skipFirstResolved = true;
    return router.subscribe("onResolved", ({ pathChanged, hrefChanged }) => {
      if (skipFirstResolved) {
        skipFirstResolved = false;
        return;
      }
      if (!pathChanged && !hrefChanged) return;
      trackPageView();
    });
  }, [router]);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <MembershipBoundary>
      <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-clip">
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <div className="min-h-screen min-w-0 flex-1">
          <Outlet />
        </div>
        <FooterAfterContent key={locationKey} />
      </div>
      </MembershipBoundary>
      <Toaster />
    </QueryClientProvider>
  );
}

function FooterAfterContent() {
  const [contentCommitted, setContentCommitted] = useState(false);
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setContentCommitted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  // Onboarding is a full-bleed flow — no house footer under Welcome / Create profile.
  if (pathname.startsWith("/onboarding")) return null;

  return contentCommitted ? <LittleMomentFooter /> : null;
}
