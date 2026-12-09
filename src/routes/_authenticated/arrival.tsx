import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Check, MapPin, Upload } from "lucide-react";
import { toast } from "sonner";

import { ArrivalShell } from "@/components/oka/arrival/arrival-shell";
import { SelectableCard, SelectableChip } from "@/components/oka/arrival/selectable-option";
import { MemberAvatar } from "@/components/oka/profile-sections";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resolvePhotoUrl, useProfile } from "@/hooks/use-profile";
import {
  ARRIVAL_STEP_COPY,
  ARRIVAL_STEP_COUNT,
  BROUGHT_HERE_OPTIONS,
  ENJOY_MEETING_OPTIONS,
  ENJOY_TOGETHER_OPTIONS,
  INTEREST_CATEGORIES,
  mergeOther,
  toggleValue,
  type ArrivalDraft,
} from "@/lib/arrival";
import { resolveEventReturnDestination } from "@/lib/event-invite";
import { AGE_RANGES } from "@/lib/profile";
import { needsArrivalSteps } from "@/lib/onboarding-rules";
import { toWebImage } from "@/lib/web-image";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { AppLoading } from "@/components/oka/app-loading";

export const Route = createFileRoute("/_authenticated/arrival")({
  head: () => ({
    meta: [
      { title: "Your arrival · Oka" },
      {
        name: "description",
        content: "A few gentle questions so the family can know who is arriving.",
      },
      { property: "og:title", content: "Your arrival · Oka" },
      { property: "og:description", content: "A few gentle questions so the family can know who is arriving." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Arrival,
});

function emptyDraft(): ArrivalDraft {
  return {
    display_name: "",
    photo_url: null,
    age_range: null,
    location: "",
    moves_around: false,
    brought_here: [],
    brought_here_other: "",
    enjoy_meeting: [],
    enjoy_meeting_other: "",
    enjoy_together: [],
    enjoy_together_other: "",
    interest_tags: [],
    interest_other: "",
  };
}

function Arrival() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: profile, isLoading } = useProfile();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<ArrivalDraft>(emptyDraft);
  const [hydrated, setHydrated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [signedPreview, setSignedPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const localPreviewRef = useRef<string | null>(null);

  useEffect(() => {
    if (!profile || hydrated) return;
    if (!needsArrivalSteps(profile)) {
      void navigate({ to: "/home", replace: true });
      return;
    }
    setDraft({
      display_name: profile.display_name ?? "",
      photo_url: profile.photo_url,
      age_range: profile.age_range,
      location: profile.location ?? "",
      moves_around: profile.moves_around === true,
      brought_here: profile.arrival_brought_here ?? [],
      brought_here_other: "",
      enjoy_meeting: profile.enjoy_meeting ?? [],
      enjoy_meeting_other: "",
      enjoy_together: profile.enjoy_together ?? [],
      enjoy_together_other: "",
      interest_tags: profile.interest_tags ?? [],
      interest_other: "",
    });
    setHydrated(true);
  }, [profile, hydrated, navigate]);

  function replaceLocalPreview(url: string | null) {
    if (localPreviewRef.current) URL.revokeObjectURL(localPreviewRef.current);
    localPreviewRef.current = url;
    setLocalPreview(url);
  }

  useEffect(() => () => replaceLocalPreview(null), []);

  useEffect(() => {
    let alive = true;
    void resolvePhotoUrl(draft.photo_url).then((url) => {
      if (!alive) return;
      setSignedPreview(url);
      if (url && localPreviewRef.current) replaceLocalPreview(null);
    });
    return () => {
      alive = false;
    };
  }, [draft.photo_url]);

  async function handleUpload(file: File) {
    file = await toWebImage(file);
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Please choose a photo under 5 MB.");
      return;
    }
    const localUrl = URL.createObjectURL(file);
    replaceLocalPreview(localUrl);
    setUploading(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setUploading(false);
      replaceLocalPreview(null);
      toast.error("Your photo was not saved. Please sign in and try again.");
      return;
    }
    const path = `${auth.user.id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (error) {
      setUploading(false);
      replaceLocalPreview(null);
      toast.error(error.message ? `That photo didn't upload. ${error.message}` : "That photo didn't upload. Please try again.");
      return;
    }
    const { error: saveError } = await supabase.from("profiles").update({ photo_url: path }).eq("id", auth.user.id);
    setUploading(false);
    if (saveError) {
      replaceLocalPreview(null);
      toast.error("We couldn't save that just now. Please try again.");
      return;
    }
    setDraft((d) => ({ ...d, photo_url: path }));
    await queryClient.invalidateQueries({ queryKey: ["profile"] });
    await queryClient.invalidateQueries({ queryKey: ["profile-photo"] });
    toast.success("Photo received.");
  }

  async function persistStep(nextStep: number, complete: boolean) {
    setSaving(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setSaving(false);
      return;
    }
    const payload = {
      display_name: draft.display_name.trim() || null,
      age_range: draft.age_range,
      location: draft.location.trim() || null,
      moves_around: draft.moves_around,
      arrival_brought_here: mergeOther(draft.brought_here, draft.brought_here_other),
      enjoy_meeting: mergeOther(draft.enjoy_meeting, draft.enjoy_meeting_other),
      enjoy_together: mergeOther(draft.enjoy_together, draft.enjoy_together_other),
      interest_tags: mergeOther(draft.interest_tags, draft.interest_other),
      ...(complete ? { arrival_completed_at: new Date().toISOString() } : {}),
    };

    const { error } = await supabase.from("profiles").update(payload).eq("id", auth.user.id);
    setSaving(false);
    if (error) {
      toast.error("We couldn't save that just now. Please try again.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["profile"] });
    if (complete) {
      const dest = await resolveEventReturnDestination(auth.user.id);
      if (dest) window.location.replace(dest);
      else void navigate({ to: "/home", replace: true });
      return;
    }
    setStep(nextStep);
  }

  function goNext() {
    if (step >= ARRIVAL_STEP_COUNT - 1) void persistStep(step, true);
    else void persistStep(step + 1, false);
  }

  function goSkip() {
    goNext();
  }

  if (isLoading || !hydrated || !profile) return <AppLoading />;

  const copy = ARRIVAL_STEP_COPY[step] ?? ARRIVAL_STEP_COPY[0];
  const photoSrc = localPreview ?? signedPreview;
  const continueLabel = step >= ARRIVAL_STEP_COUNT - 1 ? "Come on in" : "Continue";

  return (
    <ArrivalShell
      step={step}
      title={copy.title}
      helper={copy.helper}
      {...(step === 0 ? { footerNote: "You can change any of this later in your profile." } : {})}
      {...(step > 0 ? { onBack: () => setStep((s) => s - 1) } : {})}
      onSkip={goSkip}
      onContinue={goNext}
      continueLabel={continueLabel}
      busy={saving || uploading}
    >
      {step === 0 ? (
        <div className="space-y-8 rounded-2xl border border-border bg-card p-5 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <MemberAvatar src={photoSrc} name={draft.display_name} className="size-20" />
            <div className="space-y-2">
              <p className="font-medium text-foreground">Your photo</p>
              <p className="text-sm text-muted-foreground">
                A photo helps the family recognise you. Add one now or later.
              </p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUpload(file);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm text-foreground hover:bg-secondary/40 disabled:opacity-50"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                <Upload className="size-4" aria-hidden />
                {uploading ? "Uploading…" : "Upload a photo"}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="arrival-name">Your name</Label>
            <Input
              id="arrival-name"
              value={draft.display_name}
              onChange={(e) => setDraft((d) => ({ ...d, display_name: e.target.value }))}
              placeholder="Amara"
            />
          </div>

          <div className="space-y-3">
            <Label>Age range</Label>
            <div className="flex flex-wrap gap-2">
              {AGE_RANGES.map((range) => {
                const selected = draft.age_range === range;
                return (
                  <button
                    key={range}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setDraft((d) => ({ ...d, age_range: range }))}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm",
                      selected
                        ? "border-sage-deep/50 bg-sage-light/60 text-sage-deep"
                        : "border-border bg-background text-foreground",
                    )}
                  >
                    {selected ? <Check className="size-3.5" strokeWidth={2.5} aria-hidden /> : null}
                    {range}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="arrival-location">Where do you live?</Label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="arrival-location"
                className="pl-9"
                value={draft.location}
                onChange={(e) => setDraft((d) => ({ ...d, location: e.target.value }))}
                placeholder="Lagos, Nigeria"
              />
            </div>
          </div>

          <button
            type="button"
            aria-pressed={draft.moves_around}
            onClick={() => setDraft((d) => ({ ...d, moves_around: !d.moves_around }))}
            className={cn(
              "flex w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors",
              draft.moves_around
                ? "border-sage-deep/50 bg-sage-light/40"
                : "border-border bg-background",
            )}
          >
            <span
              className={cn(
                "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border",
                draft.moves_around ? "border-sage-deep bg-sage-deep text-cream" : "border-muted-foreground/40",
              )}
              aria-hidden
            >
              {draft.moves_around ? <Check className="size-3" strokeWidth={2.5} /> : null}
            </span>
            <span>
              <span className="block text-[15px] font-medium text-foreground">
                I move around and have no fixed base
              </span>
              <span className="mt-0.5 block text-sm text-muted-foreground">
                Nomads are welcome. Tell us where you are these days.
              </span>
            </span>
          </button>
        </div>
      ) : null}

      {step === 1 ? (
        <ArrivalMultiSelect
          options={BROUGHT_HERE_OPTIONS}
          selected={draft.brought_here}
          other={draft.brought_here_other}
          onToggle={(value) => setDraft((d) => ({ ...d, brought_here: toggleValue(d.brought_here, value) }))}
          onOther={(value) => setDraft((d) => ({ ...d, brought_here_other: value }))}
          layout="cards"
        />
      ) : null}

      {step === 2 ? (
        <ArrivalMultiSelect
          options={ENJOY_MEETING_OPTIONS}
          selected={draft.enjoy_meeting}
          other={draft.enjoy_meeting_other}
          onToggle={(value) => setDraft((d) => ({ ...d, enjoy_meeting: toggleValue(d.enjoy_meeting, value) }))}
          onOther={(value) => setDraft((d) => ({ ...d, enjoy_meeting_other: value }))}
          layout="cards"
        />
      ) : null}

      {step === 3 ? (
        <ArrivalMultiSelect
          options={ENJOY_TOGETHER_OPTIONS}
          selected={draft.enjoy_together}
          other={draft.enjoy_together_other}
          onToggle={(value) => setDraft((d) => ({ ...d, enjoy_together: toggleValue(d.enjoy_together, value) }))}
          onOther={(value) => setDraft((d) => ({ ...d, enjoy_together_other: value }))}
          layout="chips"
        />
      ) : null}

      {step === 4 ? (
        <div className="space-y-5">
          {INTEREST_CATEGORIES.map((category) => {
            const count = category.options.filter((option) => draft.interest_tags.includes(option)).length;
            return (
              <section key={category.id} className="rounded-2xl border border-border bg-card p-5">
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <h2 className="font-medium text-foreground">{category.title}</h2>
                  {count > 0 ? (
                    <span className="text-xs text-muted-foreground">{count} chosen</span>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {category.options.map((option) => (
                    <SelectableChip
                      key={option}
                      label={option}
                      selected={draft.interest_tags.includes(option)}
                      onToggle={() =>
                        setDraft((d) => ({ ...d, interest_tags: toggleValue(d.interest_tags, option) }))
                      }
                    />
                  ))}
                </div>
              </section>
            );
          })}
          <OtherField
            value={draft.interest_other}
            onChange={(value) => setDraft((d) => ({ ...d, interest_other: value }))}
          />
        </div>
      ) : null}
    </ArrivalShell>
  );
}

function ArrivalMultiSelect({
  options,
  selected,
  other,
  onToggle,
  onOther,
  layout,
}: {
  options: readonly string[];
  selected: string[];
  other: string;
  onToggle: (value: string) => void;
  onOther: (value: string) => void;
  layout: "cards" | "chips";
}) {
  return (
    <div className="space-y-6">
      {layout === "cards" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {options.map((option) => (
            <SelectableCard
              key={option}
              label={option}
              selected={selected.includes(option)}
              onToggle={() => onToggle(option)}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap gap-2">
            {options.map((option) => (
              <SelectableChip
                key={option}
                label={option}
                selected={selected.includes(option)}
                onToggle={() => onToggle(option)}
              />
            ))}
          </div>
        </div>
      )}
      <OtherField value={other} onChange={onOther} />
    </div>
  );
}

function OtherField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor="arrival-other" className="font-medium">
        Other
      </Label>
      <Input
        id="arrival-other"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="In your own words"
      />
    </div>
  );
}
