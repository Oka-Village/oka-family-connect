import { Link } from "@tanstack/react-router";
import { Video } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import podCover from "@/assets/pod-four-windows-warm.svg";
import { signPathBatched } from "@/lib/skills";

import { PodsButton } from "@/components/oka/pods/pods-button";
import { RegistrationSoonButton } from "@/components/oka/pods/registration-soon";
import { PODS_REGISTRATION_OPEN } from "@/lib/pods/flags";
import { SeatCircle } from "@/components/oka/pods/seat-circle";
import { EncounterTrio } from "@/components/oka/pods/encounter-trio";
import { POD_ENCOUNTER_COUNT, POD_MEMBER_SEATS } from "@/lib/pods/constants";
import { podImageSrc } from "@/lib/pods/mock-data";
import { PodAvatar } from "@/components/oka/pods/pod-avatar";
import type { PodListItem } from "@/lib/pods/types";
import { cn } from "@/lib/utils";

type Props = {
  pod: PodListItem;
  featured?: boolean;
  onWaitlist?: () => void;
  className?: string;
};

export function PodCard({ pod, featured = false, onWaitlist, className }: Props) {
  const full = pod.paid_count >= (pod.capacity_members || POD_MEMBER_SEATS);
  const memberSlots = Array.from({ length: Math.min(pod.paid_count, POD_MEMBER_SEATS) }, (_, i) => `seat-${i}`);
  const photo = pod.photo_url;
  const storedPath = photo && !photo.startsWith("http") && !photo.startsWith("/") && photo.includes("/") ? photo : null;
  const { data: signedPhoto } = useQuery({
    queryKey: ["event-photo", storedPath],
    queryFn: () => storedPath ? signPathBatched(storedPath) : Promise.resolve(null),
    enabled: !!storedPath,
    staleTime: 30 * 60_000,
  });
  const photoSrc = !photo ? podCover : storedPath ? signedPhoto : photo.startsWith("http") || photo.startsWith("/") ? photo : podImageSrc(photo);

  return (
    <article className={cn("pods-card", className)}>
      <figure className="pods-card-photo">
        <Link to="/pods/$podId" params={{ podId: pod.id }} tabIndex={-1} aria-hidden>
          {photoSrc ? <img src={photoSrc} alt="" className={cn(!photo && "object-contain! bg-sand/40")} /> : <div className="h-full w-full bg-secondary" aria-hidden />}
        </Link>
      </figure>
      <div className="pods-card-in">
        <div className="pods-card-top">
          <div>
            <p className="pods-eyebrow">
              {pod.paid_count}/{pod.capacity_members} seats
            </p>
            <h3>
              <Link to="/pods/$podId" params={{ podId: pod.id }} className="hover:underline">
                {pod.title}
              </Link>
            </h3>
            <p className="pods-by">
              <PodAvatar source={pod.host_avatar} name={pod.host_name ?? "Facilitator"} />
              Facilitated by {pod.host_name ?? "Facilitator"}
            </p>
            <p className="pods-meta">
              <Video size={20} strokeWidth={1.8} aria-hidden />
              Virtual · Google Meet
            </p>
          </div>
          <SeatCircle
            facilitatorName={pod.host_name ?? "Facilitator"}
            facilitatorAvatar={pod.host_avatar}
            members={memberSlots.map(() => "amara")}
          />
        </div>
        <EncounterTrio
          encounters={pod.encounters.map((e) => ({
            weekday: e.weekday,
            month: e.month,
            day: e.day,
            starts_at: e.starts_at,
            timezone: e.timezone,
          }))}
          mix={featured}
        />
        <div className="pods-card-foot">
          <span className="text-sm leading-5 text-[color:var(--pods-ink-secondary)]">
            {full ? (
              "This circle is complete."
            ) : (
              <>
                One sign-up covers all <span className="pods-num">{POD_ENCOUNTER_COUNT}</span> encounters.
              </>
            )}
          </span>
          {full ? (
            <PodsButton variant="outline" onClick={onWaitlist}>
              Join the waitlist
            </PodsButton>
          ) : !PODS_REGISTRATION_OPEN ? (
            <RegistrationSoonButton variant={featured ? "primary" : "outline"} />
          ) : (
            <PodsButton
              variant={featured ? "primary" : "outline"}
              href={`/pods/${pod.id}/join`}
              aria-label={`Join this pod, ${pod.title}`}
            >
              Join this pod — $175
            </PodsButton>
          )}
        </div>
      </div>
    </article>
  );
}
