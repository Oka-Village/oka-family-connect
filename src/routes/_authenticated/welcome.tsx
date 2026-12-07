import { createFileRoute, redirect } from "@tanstack/react-router";

/** Legacy entry: redirects to Home with ?welcome=true for the optional welcome dialog. */
export const Route = createFileRoute("/_authenticated/welcome")({
  head: () => ({ meta: [
    { title: "Welcome · One World Family" },
    { name: "description", content: "Find your place in One World Family and meet Guy for an optional welcome call." },
    { property: "og:title", content: "Welcome · One World Family" },
    { property: "og:description", content: "Discover ways to join, give and connect with the family." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  beforeLoad: () => { throw redirect({ to: "/home", search: { welcome: true }, replace: true }); },
});
