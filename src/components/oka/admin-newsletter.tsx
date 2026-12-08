import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, Mail } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  exportNewsletterSubscribersCsv,
  getNewsletterSubscriberCounts,
} from "@/lib/newsletter.functions";
import { NEWSLETTER_PUBLICATION_URL } from "@/lib/newsletter";

/** Staff: Substack CSV export for The Oka Journal. */
export function NewsletterSection() {
  const countsFn = useServerFn(getNewsletterSubscriberCounts);
  const exportFn = useServerFn(exportNewsletterSubscribersCsv);
  const [exporting, setExporting] = useState<"new" | "all" | null>(null);

  const counts = useQuery({
    queryKey: ["admin", "newsletter-counts"],
    queryFn: () => countsFn(),
  });

  const download = useMutation({
    mutationFn: async (onlyNotExported: boolean) => {
      setExporting(onlyNotExported ? "new" : "all");
      return exportFn({ data: { onlyNotExported } });
    },
    onSuccess: (result, onlyNotExported) => {
      const url = URL.createObjectURL(new Blob([result.csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `substack-subscribers-${onlyNotExported ? "new-" : ""}${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(
        result.count === 0
          ? "No subscribers to export"
          : `Exported ${result.count} subscriber${result.count === 1 ? "" : "s"}`,
      );
      void counts.refetch();
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => setExporting(null),
  });

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 font-serif text-2xl text-foreground">
            <Mail className="size-5 text-primary" strokeWidth={1.5} />
            Substack newsletter
          </p>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Opted-in emails for{" "}
            <a
              href={NEWSLETTER_PUBLICATION_URL}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4"
            >
              The Oka Journal
            </a>
            . Download a CSV and import it in Substack → Subscribers → Add subscribers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="rounded-full"
            disabled={exporting !== null}
            onClick={() => download.mutate(true)}
          >
            <Download className="size-4 text-primary" strokeWidth={1.5} />
            {exporting === "new" ? "Exporting…" : "Download new (.csv)"}
          </Button>
          <Button
            variant="ghost"
            className="rounded-full"
            disabled={exporting !== null}
            onClick={() => download.mutate(false)}
          >
            {exporting === "all" ? "Exporting…" : "Download all opted-in"}
          </Button>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap gap-6 text-sm text-muted-foreground">
        <p>
          Opted in:{" "}
          <span className="font-medium text-foreground">
            {counts.isLoading ? "…" : (counts.data?.optedInTotal ?? 0)}
          </span>
        </p>
        <p>
          Not yet exported:{" "}
          <span className="font-medium text-foreground">
            {counts.isLoading ? "…" : (counts.data?.notExported ?? 0)}
          </span>
        </p>
      </div>
    </section>
  );
}
