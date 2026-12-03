import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageCropDialog } from "@/components/oka/image-crop-dialog";
import { supabase } from "@/integrations/supabase/client";
import { toWebImage } from "@/lib/web-image";
import { signPaths } from "@/lib/skills";
import { podCreateSchema } from "@/lib/pods/create";

import { HeaderBand } from "@/components/oka/pods/header-band";
import { PodsButton } from "@/components/oka/pods/pods-button";
import { SeatCircle } from "@/components/oka/pods/seat-circle";
import { POD_ENCOUNTER_COUNT, POD_MEMBER_SEATS } from "@/lib/pods/constants";
import { createPod } from "@/lib/pods/pods.functions";
import { useProfile } from "@/hooks/use-profile";

type Enc = { topic: string; starts: string; ends: string };

export function PodsCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: profile } = useProfile();
  const fileRef = useRef<HTMLInputElement>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [title, setTitle] = useState("One World Family Pod");
  const [description, setDescription] = useState("");
  const [timezone, setTimezone] = useState(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  );
  const [meetUrl, setMeetUrl] = useState("");
  const [encounters, setEncounters] = useState<Enc[]>(() =>
    Array.from({ length: POD_ENCOUNTER_COUNT }, () => ({ topic: "", starts: "", ends: "" })),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void signPaths([photoUrl]).then((sign) => { if (alive) setPreview(sign(photoUrl)); });
    return () => { alive = false; };
  }, [photoUrl]);

  async function uploadPhoto(source: File) {
    if (!profile?.id) { setError("Please sign in before adding a photo."); return; }
    setUploading(true);
    setError(null);
    try {
      const file = await toWebImage(source);
      if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) throw new Error("Please choose an image under 5 MB.");
      const path = `${profile.id}/events/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file);
      if (uploadError) throw uploadError;
      setPhotoUrl(path);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That photo didn't upload. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  function up(i: number, key: keyof Enc, value: string) {
    setEncounters((prev) => prev.map((e, j) => (j === i ? { ...e, [key]: value } : e)));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (uploading || cropFile) return;
    if (!photoUrl) { setError("Please add a cover photo for your pod."); return; }
    setSaving(true);
    try {
      const result = await createPod({
        data: podCreateSchema.parse({
          title,
          description: description || null,
          photoUrl,
          timezone,
          meetUrl: meetUrl || null,
          encounters: encounters.map((enc) => ({
            topic: enc.topic,
            startsAt: new Date(enc.starts).toISOString(),
            endsAt: enc.ends ? new Date(enc.ends).toISOString() : null,
          })),
        }),
      });
      await queryClient.invalidateQueries();
      void navigate({ to: "/pods/$podId", params: { podId: result.pod.id } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the pod.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pods-ui pb-16">
      <HeaderBand
        tone="sun"
        eyebrow="Facilitator"
        title={
          <>
            Open a <i>new pod</i>
          </>
        }
        lead="Set all three encounters at once. An admin reviews it before members see it (staff publish immediately)."
      />
      <div className="pods-wrap grid items-start gap-8 py-12 max-[1100px]:grid-cols-1 lg:grid-cols-[1fr_340px]">
        <form
          onSubmit={onSubmit}
          className="flex flex-col gap-6 rounded-[var(--pods-radius-lg)] border border-[color:var(--pods-line-hairline)] bg-[color:var(--pods-surface-card)] p-8 max-[720px]:p-4"
        >
          <div className="grid gap-3">
            <label htmlFor="pod-cover" className="text-sm font-semibold">Pod cover photo (required)</label>
            {preview ? <img src={preview} alt="Pod cover preview" className="aspect-[16/9] w-full rounded-2xl bg-secondary object-contain" /> : <div className="aspect-[16/9] w-full rounded-2xl bg-accent/60" aria-hidden />}
            <input id="pod-cover" ref={fileRef} type="file" accept="image/*,.heic,.heif" className="hidden" onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                if (!file.type.startsWith("image/")) setError("Please choose an image.");
                else setCropFile(file);
              }
              e.target.value = "";
            }} />
            <Button type="button" variant="outline" className="justify-self-start rounded-full" disabled={uploading || saving} onClick={() => fileRef.current?.click()}>
              {uploading ? <Loader2 className="size-4 animate-spin" strokeWidth={1.5} /> : <Camera className="size-4 text-primary" strokeWidth={1.5} />}
              {uploading ? "Uploading…" : photoUrl ? "Change photo" : "Add a photo"}
            </Button>
            <ImageCropDialog file={cropFile} aspect={16 / 9} onCancel={() => setCropFile(null)} onDone={(file) => { setCropFile(null); void uploadPhoto(file); }} />
          </div>
          <label className="flex flex-col gap-2 text-sm font-semibold">
            Pod name
            <input
              className="min-h-12 rounded-[var(--pods-radius-md)] border border-[color:var(--pods-line-control)] bg-[color:var(--pods-surface-card)] px-4 font-normal"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              maxLength={120}
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-semibold">
            Description
            <textarea
              className="min-h-24 rounded-[var(--pods-radius-md)] border border-[color:var(--pods-line-control)] bg-[color:var(--pods-surface-card)] px-4 py-3 font-normal"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={4000}
            />
          </label>
          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-3 text-[17px] font-semibold">Three encounters</legend>
            <div className="flex flex-col gap-3">
              {encounters.map((enc, i) => (
                <div
                  key={i}
                  className="grid grid-cols-[110px_1fr_1fr] items-center gap-3 rounded-[var(--pods-radius-md)] bg-[color:var(--pods-surface-linen)] px-4 py-3 max-[720px]:grid-cols-1"
                >
                  <b className="text-sm">Encounter {i + 1}</b>
                  <input
                    className="min-h-12 rounded-[var(--pods-radius-md)] border border-[color:var(--pods-line-control)] bg-[color:var(--pods-surface-card)] px-3 font-normal"
                    placeholder="Topic"
                    value={enc.topic}
                    onChange={(e) => up(i, "topic", e.target.value)}
                    required
                    maxLength={80}
                  />
                  <input
                    type="datetime-local"
                    className="min-h-12 rounded-[var(--pods-radius-md)] border border-[color:var(--pods-line-control)] bg-[color:var(--pods-surface-card)] px-3 font-normal"
                    value={enc.starts}
                    onChange={(e) => up(i, "starts", e.target.value)}
                    required
                  />
                </div>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-4 max-[720px]:grid-cols-1">
            <label className="flex flex-col gap-2 text-sm font-semibold">
              Time zone
              <input
                className="min-h-12 rounded-[var(--pods-radius-md)] border border-[color:var(--pods-line-control)] bg-[color:var(--pods-surface-card)] px-4 font-normal"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                required
              />
            </label>
            <div className="flex flex-col gap-2 text-sm font-semibold">
              Seats
              <div className="flex min-h-12 items-center gap-3 rounded-[var(--pods-radius-md)] bg-[color:var(--pods-surface-linen)] px-4 text-sm font-normal">
                {POD_MEMBER_SEATS} members and a facilitator
              </div>
            </div>
          </div>
          <label className="flex flex-col gap-2 text-sm font-semibold">
            Meeting link
            <input
              className="min-h-12 rounded-[var(--pods-radius-md)] border border-[color:var(--pods-line-control)] bg-[color:var(--pods-surface-card)] px-4 font-normal"
              value={meetUrl}
              onChange={(e) => setMeetUrl(e.target.value)}
              placeholder="https://meet.google.com/…"
            />
            <small className="font-normal text-[color:var(--pods-ink-muted)]">
              Only shown to members of this pod.
            </small>
          </label>
          {error ? (
            <p className="rounded-[var(--pods-radius-md)] bg-[color:var(--pods-tint-fire)] px-4 py-3 text-sm text-[color:var(--pods-ink-fire)]" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <PodsButton variant="primary" type="submit" disabled={saving || uploading || !!cropFile}>
              {saving ? "Saving…" : "Send for review"}
            </PodsButton>
            <PodsButton variant="outline" href="/pods">
              Cancel
            </PodsButton>
          </div>
        </form>
        <aside className="flex flex-col gap-6">
          <div className="flex justify-center rounded-[var(--pods-radius-lg)] border border-[color:var(--pods-line-hairline)] bg-[color:var(--pods-surface-card)] p-6">
            <SeatCircle
              facilitatorName={profile?.display_name ?? "You"}
              facilitatorAvatar="ana"
              members={[]}
            />
          </div>
          <p className="text-center text-sm text-[color:var(--pods-ink-secondary)]">
            Your circle waits for {POD_MEMBER_SEATS} members.
          </p>
        </aside>
      </div>
    </div>
  );
}
