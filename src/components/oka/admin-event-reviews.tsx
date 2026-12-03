import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAdminEventReviews } from "@/lib/admin-event-reviews.functions";

function answer(value: boolean | null) {
  return value === null ? "Not answered" : value ? "Yes" : "No";
}

export function AdminEventReviews({ eventId, userId }: { eventId: string; userId: string }) {
  const [page, setPage] = useState(0);
  const fetchReviews = useServerFn(getAdminEventReviews);
  const reviews = useQuery({
    queryKey: ["event", eventId, "admin-reviews", userId, page],
    queryFn: () => fetchReviews({ data: { eventId, page } }),
  });
  const total = reviews.data?.total ?? 0;
  const pageSize = reviews.data?.pageSize ?? 20;

  return (
    <section aria-label="Event reviews" className="mt-10 border-t border-border pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl text-foreground">Event reviews</h2>
        {reviews.data && <span className="text-sm text-muted-foreground">{total} {total === 1 ? "review" : "reviews"}</span>}
      </div>
      {reviews.isPending && <p className="mt-4 text-sm text-muted-foreground">Loading reviews…</p>}
      {reviews.isError && <div className="mt-4 flex flex-wrap items-center gap-3">
        <p role="alert" className="text-sm text-destructive">Couldn't load reviews.</p>
        <Button variant="outline" size="sm" onClick={() => void reviews.refetch()}>Try again</Button>
      </div>}
      {reviews.data && total === 0 && <p className="mt-4 text-sm text-muted-foreground">No reviews submitted yet.</p>}
      <ul className="mt-5 grid gap-4">
        {reviews.data?.rows.map((review) => (
          <li key={review.id} className="min-w-0 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="break-words font-medium text-foreground">{review.memberName}</p>
              <time dateTime={review.createdAt} className="text-xs text-muted-foreground">
                {new Date(review.createdAt).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" })}
              </time>
            </div>
            {review.rating !== null && <p className="mt-3 flex items-center gap-2 text-sm text-foreground">
              <Star className="size-4 shrink-0 text-primary" strokeWidth={1.5} /> {review.rating} / 5
            </p>}
            <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <div><dt className="inline text-muted-foreground">Reported attendance: </dt><dd className="inline">{answer(review.selfAttended)}</dd></div>
              <div><dt className="inline text-muted-foreground">Completed session: </dt><dd className="inline">{answer(review.completed)}</dd></div>
            </dl>
            {review.comment && <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">{review.comment}</p>}
          </li>
        ))}
      </ul>
      {total > pageSize && <div className="mt-5 flex items-center justify-between gap-3">
        <Button variant="outline" size="icon" aria-label="Previous reviews" title="Previous reviews" disabled={page === 0 || reviews.isFetching} onClick={() => setPage((value) => value - 1)}><ChevronLeft className="size-4" strokeWidth={1.5} /></Button>
        <span className="text-sm text-muted-foreground">Page {page + 1} of {Math.ceil(total / pageSize)}</span>
        <Button variant="outline" size="icon" aria-label="Next reviews" title="Next reviews" disabled={(page + 1) * pageSize >= total || reviews.isFetching} onClick={() => setPage((value) => value + 1)}><ChevronRight className="size-4" strokeWidth={1.5} /></Button>
      </div>}
    </section>
  );
}