import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export function SeriesLeaveDialog({
  open,
  pending,
  onLeaveThisDate,
  onLeaveEveryUpcoming,
  onStay,
}: {
  open: boolean;
  pending: boolean;
  onLeaveThisDate: () => void;
  onLeaveEveryUpcoming: () => void;
  onStay: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !pending) onStay(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md gap-0 overflow-y-auto rounded-2xl border-sand bg-background p-5 shadow-xl sm:p-8">
        <DialogTitle className="text-center font-serif text-3xl font-normal tracking-normal sm:text-4xl">
          Taking a pause today
        </DialogTitle>
        <DialogDescription className="mx-auto mt-3 max-w-sm text-center leading-relaxed">
          All right — this date is yours to skip. The circle keeps meeting. Come join the next gathering when you're ready.
        </DialogDescription>
        <div className="mt-8 grid gap-3">
          <Button className="h-11 w-full rounded-full" disabled={pending} onClick={onLeaveThisDate}>
            {pending ? "Leaving…" : "Leave just this date"}
          </Button>
          <Button
            variant="outline"
            className="h-11 w-full rounded-full"
            disabled={pending}
            onClick={onLeaveEveryUpcoming}
          >
            Leave every upcoming date
          </Button>
          <Button variant="ghost" className="rounded-full" disabled={pending} onClick={onStay}>
            Stay going
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
