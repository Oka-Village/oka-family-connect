import { createFileRoute, redirect } from "@tanstack/react-router";
import { PodsEditPage } from "@/components/oka/pods/pods-edit-page";
import { podsUiDisabledRedirect } from "@/lib/pods/access";

export const Route = createFileRoute("/_authenticated/pods/$podId_/edit")({
  beforeLoad: () => {
    const to = podsUiDisabledRedirect();
    if (to) throw redirect({ to });
  },
  head: () => ({ meta: [
    { title: "Edit your pod — Oka" },
    { name: "description", content: "Update your Oka pod and its three shared encounters." },
    { property: "og:title", content: "Edit your pod — Oka" },
    { property: "og:description", content: "Update your Oka pod and its three shared encounters." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: EditRoute,
});

function EditRoute() {
  const { podId } = Route.useParams();
  return <PodsEditPage podId={podId} />;
}