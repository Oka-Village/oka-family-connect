import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";

import { AppShell } from "@/components/oka/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { saveReturnTo } from "@/lib/join-link";

/**
 * Gate for every signed-in surface. Client-only because the Supabase session
 * lives in browser storage.
 */
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    // The root MembershipBoundary already confirms the session with the server;
    // the stored session is enough here and keeps page changes instant.
    const { data: { session } } = await supabase.auth.getSession();
    const data = { user: session?.user ?? null };
    if (!data.user) {
      const next = location.href.startsWith("/") ? location.href.split("#")[0] ?? location.pathname : location.pathname;
      saveReturnTo(next);
      throw redirect({ to: "/" });
    }
    return { user: data.user };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // Onboarding and arrival are full-bleed experiences: no navigation around them.
  if (pathname.startsWith("/onboarding") || pathname.startsWith("/arrival")) {
    return <Outlet />;
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
