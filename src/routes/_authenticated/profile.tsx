import { useEffect, useRef, useState } from "react";
import { toWebImage } from "@/lib/web-image";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";

import { MemberAvatar, ProfileSections } from "@/components/oka/profile-sections";
import { MemberBadgePills, useMemberBadges } from "@/components/oka/member-badges";
import { TagInput } from "@/components/oka/tag-input";
import { MyOfferings } from "@/components/oka/my-offerings";
import { MyHouses } from "@/components/oka/my-houses";
import { NotificationPreferences } from "@/components/oka/notification-preferences";
import { ContactSettings } from "@/components/oka/contact-settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { resolvePhotoUrl, useProfile } from "@/hooks/use-profile";
import { supabase } from "@/integrations/supabase/client";
import {
  AGE_RANGES,
  INTENTIONS,
  RELATIONSHIP_STATUSES,
  nextIncompleteSection,
  profileCompleteness,
  type OkaProfile,
  type ProfileEditSectionId,
} from "@/lib/profile";
import { isValidNotificationEmail, normalizeNotificationEmail } from "@/lib/notification-email";
import { CREDIT_VALUE_LINE, PROFILE_COMPLETION_PROMPT } from "@/components/oka/credit-pill";
import { WELCOME_TALK_URL } from "@/lib/welcome-email";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "My Profile — Oka" },
      { name: "description", content: "Your presence in the Oka family." },
      { property: "og:title", content: "My Profile — Oka" },
      { property: "og:description", content: "Your presence in the Oka family." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

type Draft = Pick<
  OkaProfile,
  | "display_name" | "photo_url" | "age_range" | "location" | "relationship_status" | "profession"
  | "notification_email"
  | "gift_excited_to_give" | "gift_loved_gestures"
> & { intentions: string[]; skill_tags: string[]; travel_frequent: string[]; travel_desired: string[] };

function toDraft(p: OkaProfile): Draft {
  return {
    display_name: p.display_name, photo_url: p.photo_url, age_range: p.age_range, location: p.location,
    relationship_status: p.relationship_status, profession: p.profession,
    notification_email: p.notification_email ?? null,
    gift_excited_to_give: p.gift_excited_to_give, gift_loved_gestures: p.gift_loved_gestures,
    intentions: p.intentions ?? [], skill_tags: p.skill_tags ?? [],
    travel_frequent: p.travel_frequent ?? [], travel_desired: p.travel_desired ?? [],
  };
}

const fieldClass = "h-12 rounded-2xl border-0 bg-cream-deep px-4 shadow-none focus-visible:ring-sage";
const areaClass = "rounded-2xl border-0 bg-cream-deep px-4 py-3 shadow-none focus-visible:ring-sage";
const sageButton = "rounded-full bg-sage text-cream hover:bg-sage/90";

function ProfilePage() {
  const { data: profile, isLoading } = useProfile();
  const badges = useMemberBadges(profile?.id);
  const [editing, setEditing] = useState(false);
  const [focusSection, setFocusSection] = useState<ProfileEditSectionId | null>(null);
  const { data: photo } = useQuery({
    queryKey: ["profile-photo", profile?.photo_url],
    queryFn: () => resolvePhotoUrl(profile?.photo_url ?? null),
    enabled: Boolean(profile),
  });

  if (isLoading || !profile) {
    return (
      <div className="mx-auto flex max-w-[1280px] justify-center px-5 py-24 md:px-10 xl:px-24">
        <Loader2 className="size-6 animate-spin text-sage" strokeWidth={1.5} />
      </div>
    );
  }

  const completeness = profileCompleteness(profile);

  function openEditor(section: ProfileEditSectionId | null = null) {
    setFocusSection(section);
    setEditing(true);
  }

  function closeEditor() {
    setFocusSection(null);
    setEditing(false);
  }

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col px-5 pb-20 pt-12 md:px-10 md:pt-[84px] xl:px-24">
      <div className="mx-auto max-w-3xl">
        <p className="section-label">My profile</p>
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
          <MemberAvatar src={photo} name={profile.display_name} className="size-24 shrink-0" badges={badges.data} />
          <div className="min-w-0 flex-1">
            <h1 className="font-serif text-3xl leading-tight text-foreground sm:text-4xl md:text-5xl">
              {profile.display_name ?? "Welcome"}
            </h1>
            <div className="mt-2">
              <MemberBadgePills signals={badges.data} />
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              <Link to="/members/$memberId" params={{ memberId: profile.id }} className="text-sm text-sage hover:underline">
                See how others see you
              </Link>
              <Link to="/earnings" className="text-sm text-sage hover:underline">My Earnings</Link>
            </div>
          </div>
          {!editing && (
            <Button className={cn(sageButton, "w-full px-6 sm:w-auto")} onClick={() => openEditor()}>
              <Pencil className="size-4" strokeWidth={1.5} /> Edit profile
            </Button>
          )}
        </div>

        <PresenceBanner
          completeness={completeness}
          onContinue={() => openEditor(nextIncompleteSection(profile))}
        />

        {!editing && <SayHelloToGuyCard />}

        <div className="mt-8">
          {editing ? (
            <ProfileEditor
              profile={profile}
              focusSection={focusSection}
              onFocusApplied={() => setFocusSection(null)}
              onDone={closeEditor}
            />
          ) : (
            <>
              <ProfileSections profile={profile} onEditSection={openEditor} />
              <MyOfferings userId={profile.id} />
              <MyHouses userId={profile.id} />
            </>
          )}
        </div>
        <ContactSettings userId={profile.id} />
        <NotificationPreferences userId={profile.id} />
      </div>
    </div>
  );
}

function PresenceBanner({ completeness, onContinue }: { completeness: number; onContinue: () => void }) {
  return (
    <button
      type="button"
      onClick={onContinue}
      className="mt-8 w-full cursor-pointer rounded-3xl bg-sage-light/40 p-6 text-left transition-colors hover:bg-sage-light/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
      aria-label={completeness === 100 ? "Edit profile" : "Continue filling your profile"}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-sage-ink">Your presence</p>
          <p className="mt-2 text-sm text-sage-ink">
            {completeness === 100
              ? "Your profile is whole — the family can truly meet you."
              : `${completeness}% shared. Each detail helps the family know you a little better.`}
          </p>
          {completeness < 100 && (
            <p className="mt-2 text-xs text-sage-ink/80">
              {CREDIT_VALUE_LINE}. {PROFILE_COMPLETION_PROMPT}.
            </p>
          )}
        </div>
        <p className="font-number text-5xl font-light leading-none text-sage">{completeness}%</p>
      </div>
      <div
        className="mt-5 h-1 overflow-hidden rounded-full bg-sage/20"
        role="progressbar"
        aria-valuenow={completeness}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Profile presence"
      >
        <div className="h-full rounded-full bg-sage" style={{ width: `${completeness}%` }} />
      </div>
    </button>
  );
}

function SayHelloToGuyCard() {
  return (
    <article className="mt-6 flex flex-col gap-4 rounded-3xl border border-terracotta/35 bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h2 className="font-serif text-2xl text-foreground">Say hello to Guy</h2>
        <p className="mt-1 text-sm font-medium text-muted-foreground">Community Care &amp; Coordination</p>
        <p className="mt-2 text-sm text-muted-foreground">Here to help you find your way, connect, and share. Optional.</p>
      </div>
      <Button asChild className={cn(sageButton, "w-full shrink-0 px-6 sm:w-auto")}>
        <a href={WELCOME_TALK_URL} target="_blank" rel="noopener noreferrer">
          Book a Welcome Call
        </a>
      </Button>
    </article>
  );
}

function Pills({ options, value, onChange }: { options: readonly string[]; value: string | null; onChange: (v: string | null) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(value === o ? null : o)}
          className={cn(
            "rounded-full border px-4 py-1.5 text-sm transition-colors",
            value === o ? "border-sage bg-sage text-cream" : "border-border bg-card hover:bg-sage-light",
          )}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function Block({ id, label, hint, children }: { id?: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="surface-card scroll-mt-28 space-y-5 p-6 md:p-8">
      <div>
        <p className="section-label">{label}</p>
        {hint && <p className="mt-2 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">{children}</p>;
}

function ProfileEditor({
  profile,
  focusSection,
  onFocusApplied,
  onDone,
}: {
  profile: OkaProfile;
  focusSection: ProfileEditSectionId | null;
  onFocusApplied: () => void;
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft>(() => toDraft(profile));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  useEffect(() => {
    let alive = true;
    void resolvePhotoUrl(draft.photo_url).then((u) => alive && setPreview(u));
    return () => { alive = false; };
  }, [draft.photo_url]);

  useEffect(() => {
    if (!focusSection) return;
    const sectionId = focusSection;
    const frame = requestAnimationFrame(() => {
      const section = document.getElementById(sectionId);
      if (!section) {
        onFocusApplied();
        return;
      }
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      section.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      const focusable = section.querySelector<HTMLElement>(
        'button:not([disabled]), input:not([type="file"]):not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      focusable?.focus({ preventScroll: true });
      onFocusApplied();
    });
    return () => cancelAnimationFrame(frame);
  }, [focusSection, onFocusApplied]);

  async function upload(file: File) {
    file = await toWebImage(file);
    if (!file.type.startsWith("image/")) return void toast.error("Please choose an image.");
    if (file.size > 5 * 1024 * 1024) return void toast.error("Please choose a photo under 5 MB.");
    setUploading(true);
    const path = `${profile.id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    setUploading(false);
    if (error) return void toast.error(error.message ? `That photo didn't upload. ${error.message}` : "That photo didn't upload. Please try again.");
    set("photo_url", path);
  }

  const completeness = profileCompleteness(draft);

  async function save() {
    const notificationEmail = normalizeNotificationEmail(draft.notification_email);
    if (draft.notification_email?.trim() && !isValidNotificationEmail(draft.notification_email)) {
      return void toast.error("Please enter a valid notification email, or leave it blank.");
    }
    setSaving(true);
    const clean = (s: string | null) => (s?.trim() ? s.trim() : null);
    const payload = {
      ...draft,
      display_name: clean(draft.display_name),
      location: clean(draft.location),
      profession: clean(draft.profession),
      notification_email: notificationEmail,
      gift_excited_to_give: clean(draft.gift_excited_to_give),
      gift_loved_gestures: clean(draft.gift_loved_gestures),
      // Once every section is shared, mark the profile complete (never unset).
    };
    const { error } = await supabase.from("profiles").update(payload).eq("id", profile.id);
    setSaving(false);
    if (error) return void toast.error("Your changes didn't save. Please try again.");
    await qc.invalidateQueries({ queryKey: ["profile"] });
    await qc.invalidateQueries({ queryKey: ["directory"] });
    await qc.invalidateQueries({ queryKey: ["member", profile.id] });
    toast.success("Your profile is updated");
    onDone();
  }

  return (
    <div className="grid gap-6">
      <Block id="profile-edit-basic" label="Basic details">
        <div className="flex items-center gap-5">
          <MemberAvatar src={preview} name={draft.display_name} className="size-20" />
          <input ref={fileRef} type="file" accept="image/*,.heic,.heif" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
          <Button type="button" variant="outline" className="rounded-full" disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? <Loader2 className="size-4 animate-spin" strokeWidth={1.5} /> : <Camera className="size-4 text-sage" strokeWidth={1.5} />}
            {draft.photo_url ? "Change photo" : "Upload photo"}
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><FieldLabel>Name</FieldLabel><Input className={fieldClass} maxLength={80} value={draft.display_name ?? ""} onChange={(e) => set("display_name", e.target.value)} /></div>
          <div><FieldLabel>Location</FieldLabel><Input className={fieldClass} maxLength={120} placeholder="City, country" value={draft.location ?? ""} onChange={(e) => set("location", e.target.value)} /></div>
          <div className="sm:col-span-2"><FieldLabel>Profession</FieldLabel><Input className={fieldClass} maxLength={120} value={draft.profession ?? ""} onChange={(e) => set("profession", e.target.value)} /></div>
          <div className="sm:col-span-2">
            <FieldLabel>Notification email (optional)</FieldLabel>
            <Input
              className={fieldClass}
              type="email"
              maxLength={254}
              placeholder="Leave blank to use your login email"
              value={draft.notification_email ?? ""}
              onChange={(e) => set("notification_email", e.target.value || null)}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Event alerts, reminders, and other Oka emails go here; Google/email login is unchanged.
            </p>
          </div>
        </div>
        <div><FieldLabel>Age range</FieldLabel><Pills options={AGE_RANGES} value={draft.age_range} onChange={(v) => set("age_range", v)} /></div>
        <div><FieldLabel>Relationship status</FieldLabel><Pills options={RELATIONSHIP_STATUSES} value={draft.relationship_status} onChange={(v) => set("relationship_status", v)} /></div>
      </Block>

      <Block id="profile-edit-intentions" label="Intentions & seeking" hint="What draws you to the family? Choose any, or add your own.">
        <TagInput value={draft.intentions} onChange={(v) => set("intentions", v)} suggestions={INTENTIONS} />
      </Block>

      <Block id="profile-edit-gifts" label="The gift economy" hint="In Oka, we give freely. What would you love to offer, and what makes you feel cared for?">
        <div>
          <FieldLabel>What I'm excited to give</FieldLabel>
          <Textarea className={areaClass} rows={4} maxLength={1000} placeholder="Professional expertise, physical gifts, acts of service…" value={draft.gift_excited_to_give ?? ""} onChange={(e) => set("gift_excited_to_give", e.target.value)} />
        </div>
        <div>
          <FieldLabel>Gestures that make me feel loved when hosting</FieldLabel>
          <Textarea className={areaClass} rows={4} maxLength={1000} placeholder="A home-cooked meal, a handwritten note, help in the garden…" value={draft.gift_loved_gestures ?? ""} onChange={(e) => set("gift_loved_gestures", e.target.value)} />
        </div>
      </Block>

      <Block id="profile-edit-skills" label="Skills & expertise" hint="Press Enter after each one.">
        <TagInput value={draft.skill_tags} onChange={(v) => set("skill_tags", v)} placeholder="e.g. Pottery, Yoga, Web design" />
      </Block>

      <Block id="profile-edit-travel" label="Travel">
        <div><FieldLabel>Places I often visit</FieldLabel><TagInput value={draft.travel_frequent} onChange={(v) => set("travel_frequent", v)} placeholder="e.g. Lisbon" /></div>
        <div><FieldLabel>Places I dream of going</FieldLabel><TagInput value={draft.travel_desired} onChange={(v) => set("travel_desired", v)} placeholder="e.g. Kyoto" /></div>
      </Block>

      <div className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-card p-4 shadow-lifted lg:bottom-6">
        <p className="text-sm text-muted-foreground">{completeness}% shared</p>
        <div className="flex gap-3">
          <Button variant="ghost" className="rounded-full" onClick={onDone} disabled={saving}>Cancel</Button>
          <Button className={cn(sageButton, "px-6")} onClick={save} disabled={saving || uploading}>
            {saving && <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />} Save profile
          </Button>
        </div>
      </div>
    </div>
  );
}
