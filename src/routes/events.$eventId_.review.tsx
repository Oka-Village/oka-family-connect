import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { EventPageShell } from "@/components/oka/event-page-shell";
import { EventSignIn } from "@/components/oka/event-sign-in";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUserId } from "@/hooks/use-is-admin";
import { getEventReviewFn, upsertEventReviewFn } from "@/lib/event-points.functions";
import { isEventReviewOpen, validateReviewResponse, type EventReviewResponse } from "@/lib/open-accounting/event-points";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/events/$eventId_/review")({
  head: () => ({
    meta: [
      { title: "Event review — Oka" },
      { name: "description", content: "Share whether you attended and how the gathering went." },
      { property: "og:title", content: "Event review — Oka" },
      { property: "og:description", content: "Share whether you attended and how the gathering went." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: () => (
    <EventPageShell>
      <EventReviewPage />
    </EventPageShell>
  ),
});

type Draft = {
  selfReportedAttended: boolean | null;
  completed: boolean | null;
  rating: number | null;
  comment: string;
};

function EventReviewPage() {
  const { eventId } = Route.useParams();
  const { data: uid, isPending: userPending } = useCurrentUserId();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const reviewQuery = useQuery({
    queryKey: ["event", eventId, "review", uid ?? null],
    queryFn: () => getEventReviewFn({ data: { eventId } }),
    enabled: Boolean(uid),
  });

  const [draft, setDraft] = useState<Draft>({
    selfReportedAttended: null,
    completed: null,
    rating: null,
    comment: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!reviewQuery.data || hydrated) return;
    const existing = reviewQuery.data.review;
    setDraft({
      selfReportedAttended: existing?.self_attended ?? null,
      completed: existing?.completed ?? null,
      rating: existing?.rating ?? null,
      comment: existing?.comment ?? "",
    });
    setHydrated(true);
  }, [reviewQuery.data, hydrated]);

  const save = useMutation({
    mutationFn: () =>
      upsertEventReviewFn({
        data: {
          eventId,
          selfAttended: draft.selfReportedAttended === true,
          completed: draft.selfReportedAttended === true ? draft.completed : null,
          rating: draft.selfReportedAttended === true ? draft.rating : null,
          comment: draft.selfReportedAttended === true ? draft.comment : "",
        },
      }),
    onSuccess: () => {
      toast.success("Thanks — your review is saved.");
      setError(null);
      void qc.invalidateQueries({ queryKey: ["event", eventId, "review"] });
      void qc.invalidateQueries({ queryKey: ["event", eventId] });
      void navigate({ to: "/events/$eventId", params: { eventId } });
    },
    onError: (err: Error) => {
      setError(err.message);
      toast.error(err.message || "Couldn't save your review.");
    },
  });

  if (userPending) {
    return <div className="mx-auto max-w-lg px-6 py-16 text-sm text-muted-foreground">Loading…</div>;
  }

  if (!uid) {
    return (
      <div className="mx-auto max-w-lg px-6 py-16">
        <p className="section-label">After the gathering</p>
        <h1 className="mt-2 font-serif text-3xl text-foreground">Sign in to leave a review</h1>
        <p className="mt-3 text-sm text-muted-foreground">Your answers help facilitators and Event Points.</p>
        <div className="mt-6">
          <EventSignIn label="Sign in to review" description="Sign in to share whether you attended." />
        </div>
      </div>
    );
  }

  if (reviewQuery.isLoading) {
    return <div className="mx-auto max-w-lg px-6 py-16 text-sm text-muted-foreground">Loading…</div>;
  }

  if (reviewQuery.isError || !reviewQuery.data) {
    return (
      <div className="mx-auto max-w-lg px-6 py-16">
        <p className="text-sm text-destructive" role="alert">
          {(reviewQuery.error as Error | null)?.message ?? "This review isn't available."}
        </p>
        <Link to="/events/$eventId" params={{ eventId }} className="mt-4 inline-block text-sm underline">
          Back to event
        </Link>
      </div>
    );
  }

  const { event, eligibility } = reviewQuery.data;

  if (!isEventReviewOpen(event.endsAt)) {
    return (
      <div className="mx-auto max-w-lg px-6 py-16">
        <p className="section-label">After the gathering</p>
        <h1 className="mt-2 font-serif text-3xl text-foreground">Reviews are closed</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Reviews can be shared until 48 hours after the gathering ends.
          {reviewQuery.data.review ? " Your review was saved." : ""}
        </p>
        <Link to="/events/$eventId" params={{ eventId }} className="mt-4 inline-block text-sm underline">
          Back to event
        </Link>
      </div>
    );
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const response: EventReviewResponse = {
      eventId,
      memberId: uid!,
      selfReportedAttended: draft.selfReportedAttended,
      completed: draft.completed,
      rating: draft.rating,
      comment: draft.comment,
      shared: false,
      rsvp: eligibility.going,
    };
    const problem = validateReviewResponse(response);
    if (problem) {
      setError(problem);
      return;
    }
    save.mutate();
  }

  return (
    <div className="mx-auto max-w-lg px-6 py-10 sm:py-14">
      <Link to="/events/$eventId" params={{ eventId }} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        Back to event
      </Link>
      <p className="section-label mt-6">After the gathering</p>
      <h1 className="mt-2 font-serif text-3xl text-foreground sm:text-4xl">{event.title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        One answer per member. You can edit until 48 hours after the gathering ends. Your “I attended” answer is separate from
        host check-in
        {eligibility.attended ? " (you’re already marked attended)." : "."}
      </p>

      <form className="mt-8 flex flex-col gap-6" onSubmit={onSubmit}>
        <fieldset>
          <legend className="text-sm font-medium text-foreground">Did you attend?</legend>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Choice
              pressed={draft.selfReportedAttended === true}
              onClick={() => setDraft((d) => ({ ...d, selfReportedAttended: true }))}
            >
              Yes
            </Choice>
            <Choice
              pressed={draft.selfReportedAttended === false}
              onClick={() =>
                setDraft((d) => ({
                  ...d,
                  selfReportedAttended: false,
                  completed: null,
                  rating: null,
                  comment: "",
                }))
              }
            >
              No
            </Choice>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">If No, you’re done — save to record that.</p>
        </fieldset>

        {draft.selfReportedAttended === true && (
          <>
            <fieldset>
              <legend className="text-sm font-medium text-foreground">Did you complete the session?</legend>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Choice pressed={draft.completed === true} onClick={() => setDraft((d) => ({ ...d, completed: true }))}>
                  Yes
                </Choice>
                <Choice pressed={draft.completed === false} onClick={() => setDraft((d) => ({ ...d, completed: false }))}>
                  No
                </Choice>
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm font-medium text-foreground">Rating (optional)</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Choice
                    key={star}
                    pressed={draft.rating === star}
                    onClick={() => setDraft((d) => ({ ...d, rating: star }))}
                  >
                    {star}★
                  </Choice>
                ))}
                <Choice pressed={draft.rating === null} onClick={() => setDraft((d) => ({ ...d, rating: null }))}>
                  Clear
                </Choice>
              </div>
            </fieldset>

            <label className="block text-sm font-medium text-foreground">
              Comment (optional)
              <Textarea
                className="mt-3 min-h-28 rounded-2xl"
                value={draft.comment}
                onChange={(event) => setDraft((d) => ({ ...d, comment: event.target.value }))}
                placeholder="A written note needs a 1–5 star rating"
              />
            </label>
          </>
        )}

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        <Button type="submit" className="rounded-full" disabled={save.isPending || draft.selfReportedAttended === null}>
          {save.isPending ? "Saving…" : "Save review"}
        </Button>
      </form>
    </div>
  );
}

function Choice({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant={pressed ? "default" : "outline"}
      className={cn("rounded-full", pressed && "shadow-soft")}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
