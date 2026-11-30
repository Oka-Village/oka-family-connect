import { createFileRoute, redirect } from "@tanstack/react-router";

import { PodsDetailPage } from "@/components/oka/pods/pods-detail-page";
import { podsUiDisabledRedirect } from "@/lib/pods/access";

export const Route = createFileRoute("/_authenticated/pods/$podId")({
  beforeLoad: () => {
    const to = podsUiDisabledRedirect();
    if (to) throw redirect({ to });
  },
  head: () => ({
    meta: [
      { title: "My pod — Oka" },
      { name: "description", content: "Your Oka pod, facilitator and three shared encounters." },
      { property: "og:title", content: "My pod — Oka" },
      { property: "og:description", content: "Your Oka pod, facilitator and three shared encounters." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DetailRoute,
});

function DetailRoute() {
  const { podId } = Route.useParams();
  return <PodsDetailPage podId={podId} />;
}
