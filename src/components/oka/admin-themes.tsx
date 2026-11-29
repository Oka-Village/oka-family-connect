import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toWebImage } from "@/lib/web-image";
import { themeSubmitAction } from "@/lib/theme-submit";
import { THEME_BUCKET, currentKey, isValidThemeKey, periodLabel, useTheme, type ThemeKind, type ThemeRow } from "@/lib/themes";

const KIND_LABEL: Record<ThemeKind, string> = { month: "Month", week: "Week", day: "Day" };
const KINDS: ThemeKind[] = ["month", "week", "day"];

function keyFieldLabel(kind: ThemeKind) {
  if (kind === "month") return "Month (YYYY-MM)";
  if (kind === "week") return "ISO week (YYYY-WW)";
  return "Day (YYYY-MM-DD)";
}

function LivePreview({ kind, onEdit }: { kind: ThemeKind; onEdit: () => void }) {
  const { data, isLoading } = useTheme(kind);
  return (
    <div className="surface-card flex items-center gap-4 p-4">
      <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-secondary">
        {data?.imageUrl && <img src={data.imageUrl} alt="" className="size-full object-cover" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="section-label">Live {kind === "month" ? "this month" : kind === "week" ? "this week" : "today"} · {periodLabel(kind, currentKey(kind))}</p>
        <p className="mt-1 truncate font-serif text-xl text-foreground">{isLoading ? "…" : data?.title ?? "Nothing set yet"}</p>
      </div>
      {data && <Button type="button" variant="outline" className="shrink-0 rounded-full" onClick={onEdit}>Edit</Button>}
    </div>
  );
}

function ThemeForm({ kind, period, snapshot, prefill, onSavingChange }: {
  kind: ThemeKind;
  prefill: boolean;
  period: string;
  snapshot: ThemeRow | null;
  onSavingChange: (saving: boolean) => void;
}) {
  const qc = useQueryClient();
  const [title, setTitle] = useState(prefill ? snapshot?.title ?? "" : "");
  const [body, setBody] = useState(prefill ? snapshot?.body ?? "" : "");
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const saved = Boolean(snapshot);
  const action = themeSubmitAction(title, saved);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) { setFilePreview(null); return; }
    const url = URL.createObjectURL(file);
    setFilePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function save() {
    if (saving || action === "disabled") return;
    setSaving(true);
    onSavingChange(true);
    try {
      if (action === "clear" && snapshot) {
        const { data, error } = await supabase.from("themes").delete().eq("id", snapshot.id).eq("kind", kind).eq("period_key", period).select("id");
        if (error) throw error;
        if (!data?.some((row) => row.id === snapshot.id)) throw new Error("Theme wasn't removed. Please try again.");
        setTitle("");
        setBody("");
        setFile(null);
        if (fileInput.current) fileInput.current.value = "";
        await qc.invalidateQueries({ queryKey: ["theme"] });
        toast.success("Theme removed");
        return;
      }
      let image_path = snapshot?.image_path ?? null;
      if (file) {
        const displayFile = await toWebImage(file);
        const ext = displayFile.name.split(".").pop()?.toLowerCase() || "jpg";
        image_path = `${kind}/${period}-${Date.now()}.${ext}`;
        const { error } = await supabase.storage.from(THEME_BUCKET).upload(image_path, displayFile, { contentType: displayFile.type });
        if (error) throw error;
      }
      const { error } = await supabase.from("themes").upsert({ kind, period_key: period, title: title.trim(), body: body.trim() || null, image_path }, { onConflict: "kind,period_key" });
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["theme"] });
      toast.success(saved ? "Theme updated" : "Theme saved");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
    } catch (error) {
      toast.error(error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String(error.message) : "Couldn't save the theme. Please try again.");
    } finally {
      setSaving(false);
      onSavingChange(false);
    }
  }

  const preview = filePreview ?? (prefill ? snapshot?.imageUrl : null);
  return (
    <form className="flex flex-col gap-5" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <fieldset disabled={saving} className="flex min-w-0 flex-col gap-5">
        <label className="flex flex-col gap-1 text-sm text-muted-foreground">Title<Input value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="flex flex-col gap-1 text-sm text-muted-foreground">Body<Textarea value={body} maxLength={600} rows={4} onChange={(event) => setBody(event.target.value)} /></label>
        <div className="flex flex-wrap items-center gap-4">
          {preview && <img src={preview} alt="Theme preview" className="size-20 shrink-0 rounded-xl object-cover" />}
          <label className="flex min-w-0 flex-col gap-1 text-sm text-muted-foreground">Image<Input ref={fileInput} className="max-w-full sm:w-80" type="file" accept="image/*,.heic,.heif" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label>
        </div>
        <div><Button type="submit" className="rounded-full" disabled={saving || action === "disabled"}>{saving ? "Saving…" : action === "clear" ? "Clear theme" : saved ? "Update theme" : "Save theme"}</Button></div>
      </fieldset>
    </form>
  );
}

export function ThemesSection() {
  const [kind, setKind] = useState<ThemeKind>("month");
  const [period, setPeriod] = useState(currentKey("month"));
  const [saving, setSaving] = useState(false);
  const [prefill, setPrefill] = useState(false);
  const [editRevision, setEditRevision] = useState(0);
  const editor = useRef<HTMLDivElement>(null);
  const valid = isValidThemeKey(kind, period);
  const existing = useTheme(kind, period);

  function selectKind(next: ThemeKind) {
    if (saving) return;
    setKind(next);
    setPeriod(currentKey(next));
    setPrefill(false);
  }

  return (
    <section className="mt-10 flex flex-col gap-8">
      <div className="grid gap-4 md:grid-cols-3">
        {KINDS.map((item) => <LivePreview key={item} kind={item} onEdit={() => { if (saving) return; selectKind(item); setPrefill(true); setEditRevision((value) => value + 1); editor.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }} />)}
      </div>
      <div ref={editor} className="surface-card flex min-w-0 flex-col gap-5 p-6">
        <div className="flex flex-wrap items-end gap-3">
          <Tabs value={kind} onValueChange={(value) => { if (value === "month" || value === "week" || value === "day") selectKind(value); }}>
            <TabsList aria-label="Theme period" className="h-auto gap-2 bg-transparent p-0">
              {KINDS.map((item) => <TabsTrigger key={item} disabled={saving} value={item} className="rounded-full border border-border px-4 py-2 font-normal data-[state=active]:border-transparent data-[state=active]:bg-secondary data-[state=active]:text-secondary-foreground data-[state=active]:shadow-none">{KIND_LABEL[item]}</TabsTrigger>)}
            </TabsList>
          </Tabs>
          <label className="flex flex-col gap-1 text-sm text-muted-foreground">{keyFieldLabel(kind)}<Input value={period} disabled={saving} onChange={(event) => { setPeriod(event.target.value.trim()); setPrefill(false); }} className="w-40 rounded-full" aria-invalid={!valid} /></label>
          {valid && <span className="pb-2 text-sm text-muted-foreground">{periodLabel(kind, period)}</span>}
        </div>
        {!valid ? <p role="alert" className="text-sm text-destructive">Enter a valid period.</p> : existing.isPending ? <p role="status" className="text-sm text-muted-foreground">Loading…</p> : existing.isError ? <div className="flex items-center gap-3"><p role="alert" className="text-sm text-destructive">Couldn't load this theme.</p><Button variant="outline" onClick={() => void existing.refetch()}>Retry</Button></div> : <ThemeForm key={`${kind}/${period}/${prefill ? "edit" : "new"}/${editRevision}`} prefill={prefill} kind={kind} period={period} snapshot={existing.data ?? null} onSavingChange={setSaving} />}
      </div>
    </section>
  );
}
