import { useEffect, useState } from "react";
import { toWebImage } from "@/lib/web-image";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  THEME_BUCKET,
  currentKey,
  isValidThemeKey,
  periodLabel,
  useTheme,
  type ThemeKind,
  type ThemeRow,
} from "@/lib/themes";

const KIND_LABEL: Record<ThemeKind, string> = { month: "Month", week: "Week", day: "Day" };

function keyFieldLabel(kind: ThemeKind) {
  if (kind === "month") return "Month (YYYY-MM)";
  if (kind === "week") return "ISO week (YYYY-WW)";
  return "Day (YYYY-MM-DD)";
}

function liveLabel(kind: ThemeKind) {
  if (kind === "month") return "this month";
  if (kind === "week") return "this week";
  return "today";
}

function LivePreview({ kind, onEdit }: { kind: ThemeKind; onEdit: () => void }) {
  const { data, isLoading } = useTheme(kind);
  return (
    <div className="surface-card flex items-center gap-4 p-4">
      <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-secondary">
        {data?.imageUrl && <img src={data.imageUrl} alt="" className="size-full object-cover" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="section-label">
          Live {liveLabel(kind)} · {periodLabel(kind, currentKey(kind))}
        </p>
        <p className="mt-1 truncate font-serif text-xl text-foreground">
          {isLoading ? "…" : data?.title ?? "Nothing set yet"}
        </p>
      </div>
      <Button type="button" variant="outline" className="shrink-0 rounded-full" onClick={onEdit}>
        Edit
      </Button>
    </div>
  );
}

type EditorState = {
  kind: ThemeKind;
  key: string;
  title: string;
  body: string;
  imagePath: string | null;
  imageUrl: string | null;
  file: File | null;
  isUpdate: boolean;
};

function ThemeEditDialog({
  open,
  onOpenChange,
  kind,
  snapshot,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: ThemeKind;
  /** Frozen at Edit click so refetches never wipe the form. */
  snapshot: ThemeRow | null;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<EditorState | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      setForm(null);
      return;
    }
    setForm({
      kind,
      key: snapshot?.period_key ?? currentKey(kind),
      title: snapshot?.title ?? "",
      body: snapshot?.body ?? "",
      imagePath: snapshot?.image_path ?? null,
      imageUrl: snapshot?.imageUrl ?? null,
      file: null,
      isUpdate: Boolean(snapshot),
    });
    // Intentionally only re-init when the dialog opens for a kind/snapshot pair.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- snapshot is frozen by parent at open
  }, [open, kind]);

  const valid = form ? isValidThemeKey(form.kind, form.key) : false;
  const previewSrc = form?.file ? URL.createObjectURL(form.file) : form?.imageUrl;

  async function save() {
    if (!form || !form.title.trim() || !valid) return;
    setSaving(true);
    try {
      let image_path = form.imagePath;
      if (form.file) {
        const displayFile = await toWebImage(form.file);
        const ext = displayFile.name.split(".").pop()?.toLowerCase() || "jpg";
        image_path = `${form.kind}/${form.key}-${Date.now()}.${ext}`;
        const { error } = await supabase.storage.from(THEME_BUCKET).upload(image_path, displayFile, { contentType: displayFile.type });
        if (error) throw error;
      }
      const { error } = await supabase
        .from("themes")
        .upsert(
          {
            kind: form.kind,
            period_key: form.key,
            title: form.title.trim(),
            body: form.body.trim() || null,
            image_path,
          },
          { onConflict: "kind,period_key" },
        );
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["theme"] });
      toast.success(form.isUpdate ? "Theme updated" : "Theme saved");
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err && "message" in err
            ? String((err as { message: unknown }).message)
            : "Couldn't save the theme. Please try again.";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl p-6 sm:p-8">
        <DialogHeader>
          <DialogTitle className="font-serif text-3xl font-normal tracking-normal">
            {form?.isUpdate ? `Edit ${KIND_LABEL[kind].toLowerCase()} theme` : `New ${KIND_LABEL[kind].toLowerCase()} theme`}
          </DialogTitle>
          <DialogDescription>
            {form?.isUpdate
              ? "Update the saved theme for this period."
              : "Create a theme for this period. Home will show it when the period is current."}
          </DialogDescription>
        </DialogHeader>

        {form ? (
          <div className="mt-6 flex flex-col gap-5">
            <label className="flex flex-col gap-1 text-sm text-muted-foreground">
              {keyFieldLabel(form.kind)}
              <Input
                value={form.key}
                onChange={(e) => setForm({ ...form, key: e.target.value.trim() })}
                className="rounded-full"
                aria-invalid={!valid}
              />
              {valid ? <span className="text-sm text-muted-foreground">{periodLabel(form.kind, form.key)}</span> : null}
            </label>
            <label className="flex flex-col gap-1 text-sm text-muted-foreground">
              Title
              <Input value={form.title} maxLength={120} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-sm text-muted-foreground">
              Body
              <Textarea value={form.body} maxLength={600} rows={4} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </label>
            <div className="flex flex-wrap items-center gap-4">
              {previewSrc ? <img src={previewSrc} alt="" className="size-20 rounded-xl object-cover" /> : null}
              <label className="flex flex-col gap-1 text-sm text-muted-foreground">
                Image
                <Input type="file" accept="image/*,.heic,.heif" onChange={(e) => setForm({ ...form, file: e.target.files?.[0] ?? null })} />
              </label>
            </div>
            <div>
              <Button className="rounded-full" disabled={saving || !form.title.trim() || !valid} onClick={() => void save()}>
                {saving ? "Saving…" : form.isUpdate ? "Update theme" : "Save theme"}
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

type EditSession = { kind: ThemeKind; snapshot: ThemeRow | null };

export function ThemesSection() {
  const [session, setSession] = useState<EditSession | null>(null);
  const month = useTheme("month");
  const week = useTheme("week");
  const day = useTheme("day");

  function openEdit(kind: ThemeKind) {
    const snapshot = kind === "month" ? month.data : kind === "week" ? week.data : day.data;
    setSession({ kind, snapshot: snapshot ?? null });
  }

  return (
    <section className="mt-10 flex flex-col gap-8">
      <div className="grid gap-4 md:grid-cols-3">
        <LivePreview kind="month" onEdit={() => openEdit("month")} />
        <LivePreview kind="week" onEdit={() => openEdit("week")} />
        <LivePreview kind="day" onEdit={() => openEdit("day")} />
      </div>
      <p className="text-sm text-muted-foreground">
        Use Edit on a card to create or update that theme. Home shows only admin-saved month, week, and day.
      </p>
      {session ? (
        <ThemeEditDialog
          open
          kind={session.kind}
          snapshot={session.snapshot}
          onOpenChange={(open) => {
            if (!open) setSession(null);
          }}
        />
      ) : null}
    </section>
  );
}
