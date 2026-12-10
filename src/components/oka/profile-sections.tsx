import { useState } from "react";
import { Gift, Heart, MapPin, Plane, Sparkles, User } from "lucide-react";

import { MemberBadgeCrest } from "@/components/oka/member-badges";
import { TagList } from "@/components/oka/tag-input";
import {
  SECTION_WHY,
  sectionHasEmptyFields,
  type OkaProfile,
  type ProfileEditSectionId,
} from "@/lib/profile";
import type { MemberBadgeSignals } from "@/lib/member-badges";
import { cn } from "@/lib/utils";

export function MemberAvatar({
  src,
  name,
  className = "size-20",
  badges,
}: {
  src: string | null | undefined;
  name?: string | null | undefined;
  className?: string;
  /** When set, shows pod sage ring and strongest crest on the avatar. */
  badges?: MemberBadgeSignals | null | undefined;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const photo = src && failed !== src ? (
    <img
      src={src}
      alt={name ?? "Member photo"}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(src)}
      className={cn(className, "shrink-0 rounded-full bg-secondary object-cover")}
    />
  ) : (
    <span className={cn(className, "flex shrink-0 items-center justify-center rounded-full bg-secondary")}>
      <User className="size-1/3 text-primary" strokeWidth={1.5} />
    </span>
  );

  if (!badges) return photo;

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 rounded-full",
        badges.pod_member && "shadow-[0_0_0_2px_var(--background),0_0_0_4px_#6FA887]",
      )}
    >
      {photo}
      <MemberBadgeCrest signals={badges} />
    </span>
  );
}

function Section({
  icon: Icon,
  label,
  sectionId,
  profile,
  onEditSection,
  children,
}: {
  icon: typeof User;
  label: string;
  sectionId: ProfileEditSectionId;
  profile: OkaProfile;
  onEditSection?: (id: ProfileEditSectionId) => void;
  children: React.ReactNode;
}) {
  const showAdd = Boolean(onEditSection) && sectionHasEmptyFields(profile, sectionId);
  return (
    <section className="surface-card p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="section-label flex items-center gap-2">
          <Icon className="size-4 text-sage" strokeWidth={1.5} />
          {label}
        </p>
        {showAdd && onEditSection && (
          <div className="flex min-w-0 flex-1 flex-col items-end gap-1 sm:max-w-[14rem]">
            <button
              type="button"
              onClick={() => onEditSection(sectionId)}
              className="rounded-full border border-sage/40 bg-card px-3 py-1 text-xs font-medium text-sage hover:bg-sage-light"
            >
              Add
            </button>
            <p className="text-right text-xs text-muted-foreground">{SECTION_WHY[sectionId]}</p>
          </div>
        )}
      </div>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="mt-1 whitespace-pre-line text-foreground">{value?.trim() || <span className="font-serif text-lg italic text-muted-foreground">Not shared yet</span>}</p>
    </div>
  );
}

/** Read-only rendering of every profile section; shared by My Profile and member pages. */
export function ProfileSections({
  profile,
  onEditSection,
}: {
  profile: OkaProfile;
  onEditSection?: (id: ProfileEditSectionId) => void;
}) {
  const editSection = onEditSection ? { onEditSection } : {};
  return (
    <div className="grid gap-6">
      <Section icon={MapPin} label="Basic details" sectionId="profile-edit-basic" profile={profile} {...editSection}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Location" value={profile.location} />
          <Field label="Age range" value={profile.age_range} />
          <Field label="Relationship status" value={profile.relationship_status} />
          <Field label="Profession" value={profile.profession} />
        </div>
      </Section>
      <Section icon={Heart} label="Intentions & seeking" sectionId="profile-edit-intentions" profile={profile} {...editSection}>
        <TagList tags={profile.intentions} />
      </Section>
      <Section icon={Gift} label="The gift economy" sectionId="profile-edit-gifts" profile={profile} {...editSection}>
        <Field label="What I'm excited to give" value={profile.gift_excited_to_give} />
        <Field label="Gestures that make me feel loved when hosting" value={profile.gift_loved_gestures} />
      </Section>
      <Section icon={Sparkles} label="Skills & expertise" sectionId="profile-edit-skills" profile={profile} {...editSection}>
        <TagList tags={profile.skill_tags} />
      </Section>
      <Section icon={Plane} label="Travel" sectionId="profile-edit-travel" profile={profile} {...editSection}>
        <div>
          <p className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">Often found in</p>
          <TagList tags={profile.travel_frequent} />
        </div>
        <div>
          <p className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">Dreaming of</p>
          <TagList tags={profile.travel_desired} />
        </div>
      </Section>
    </div>
  );
}
