import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, MessageSquareHeart } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getEventReviewFn } from "@/lib/event-points.functions";
import { accountingMonthId, isReviewWindowOpen } from "@/lib/open-accounting/event-points";

function windowOpen(endsAt: string) {
  try {
    return isReviewWindowOpen(accountingMonthId(endsAt), new Date());
  } catch {
    return false;
  }
}

export function EventReviewLink({ eventId, userId }: { eventId: string; userId: string }) {
  const fetchReview = useServerFn(getEventReviewFn);
  const q = useQuery({
    queryKey: ["event", eventId, "review", userId],
    queryFn: () => fetchReview({ data: { eventId } }),
  });
  if (!q.data) return null;
  const submitted = Boolean(q.data.review);
  if (!submitted && !windowOpen(q.data.event.endsAt)) return null;
  return (
    <section aria-label="Your review" className="mt-6 border-t border-border pt-5">
      <p className="section-label">Your review</p>
      {submitted ? (
        <Button variant="outline" className="mt-3 rounded-full" disabled>
          <Check className="size-4" strokeWidth={1.5} /> Review submitted
        </Button>
      ) : (
        <Button asChild className="mt-3 rounded-full">
          <Link to="/events/$eventId/review" params={{ eventId }}>
            <MessageSquareHeart className="size-4" strokeWidth={1.5} /> Leave a review
          </Link>
        </Button>
      )}
    </section>
  );
}
