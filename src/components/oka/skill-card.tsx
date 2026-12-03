import { Link } from "@tanstack/react-router";
import { ChevronRight, Clock, MapPin, Sparkles, Video } from "lucide-react";

import { FavoriteButton } from "@/components/oka/favorite-button";
import { MemberAvatar } from "@/components/oka/profile-sections";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { SKILL_FORMAT_LABELS, formatDuration, type SkillRow } from "@/lib/skills";

type MoreSkill = Pick<SkillRow, "id" | "title" | "category" | "format" | "duration_minutes">;

export function SkillCard({ skill, moreCount = 0, others = [] }: { skill: SkillRow & { photo?: string | null; hostPhoto?: string | null }; moreCount?: number; others?: MoreSkill[] }) {
  const FormatIcon = skill.format === "virtual" ? Video : MapPin;
  const name = skill.owner?.display_name ?? "Oka member";
  const all: MoreSkill[] = [skill, ...others];
  return (
    <div className="surface-card discovery-card relative flex h-full flex-col overflow-hidden">
    <Link
      to="/skills/$skillId"
      params={{ skillId: skill.id }}
      className="group flex flex-1 flex-col"
    >
      {skill.photo ? (
        <img src={skill.photo} alt="" loading="lazy" decoding="async" className="aspect-[4/3] w-full bg-secondary object-cover" />
      ) : (
        <div className="flex aspect-[4/3] w-full items-center justify-center bg-accent/60">
          <Sparkles className="size-10 text-primary" strokeWidth={1.25} />
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2">
          {skill.category && (
            <span className="rounded-full bg-secondary px-3 py-0.5 text-xs uppercase tracking-widest text-secondary-foreground">{skill.category}</span>
          )}
          <span className="flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">
            <FormatIcon className="size-3 text-primary" strokeWidth={1.5} />{SKILL_FORMAT_LABELS[skill.format]}
          </span>
        </div>
        <h3 className="mt-3 font-serif text-2xl leading-tight text-foreground group-hover:text-primary">{skill.title}</h3>
        {skill.duration_minutes && (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Clock className="size-3.5 text-primary" strokeWidth={1.5} />{formatDuration(skill.duration_minutes)}
          </p>
        )}
      </div>
    </Link>
      <div className="flex items-center gap-2 px-5 pb-5">
        <MemberAvatar src={skill.hostPhoto} name={skill.owner?.display_name} className="size-7 shrink-0" />
        <span className="min-w-0 truncate text-sm text-foreground">{name}</span>
        {moreCount > 0 && (others.length > 0 ? (
          <Dialog>
            <DialogTrigger asChild>
              <button type="button" className="ml-auto shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground transition-colors hover:bg-primary hover:text-primary-foreground">+{moreCount} more {moreCount === 1 ? "offering" : "offerings"}</button>
            </DialogTrigger>
            <DialogContent className="rounded-2xl bg-background sm:max-w-md">
              <DialogHeader>
                <p className="section-label">Offerings</p>
                <DialogTitle className="font-serif text-3xl font-normal">Everything {name} offers</DialogTitle>
                <DialogDescription>Choose an offering to see the details and request a session.</DialogDescription>
              </DialogHeader>
              <ul className="mt-2 space-y-3">
                {all.map((s) => (
                  <li key={s.id}>
                    <Link to="/skills/$skillId" params={{ skillId: s.id }} className="group flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition-colors hover:border-primary/40">
                      <Sparkles className="size-4 shrink-0 text-primary" strokeWidth={1.5} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-serif text-lg leading-snug text-foreground group-hover:text-primary">{s.title}</span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">{[s.category, SKILL_FORMAT_LABELS[s.format], s.duration_minutes ? formatDuration(s.duration_minutes) : null].filter(Boolean).join(" · ")}</span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-primary" strokeWidth={1.5} />
                    </Link>
                  </li>
                ))}
              </ul>
            </DialogContent>
          </Dialog>
        ) : (
          <span className="ml-auto shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground">+{moreCount} more {moreCount === 1 ? "offering" : "offerings"}</span>
        ))}
      </div>
    <FavoriteButton type="skill" itemRef={skill.id} className="absolute right-3 top-3" />
    </div>
  );
}
