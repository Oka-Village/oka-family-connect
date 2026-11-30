import { useState } from "react";
import { podAvatarUrl } from "@/lib/pods/avatar";

export function PodAvatar({ source, name }: { source: string | null | undefined; name: string }) {
  const src = podAvatarUrl(source);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase() || "F";

  if (src && failedSrc !== src) {
    return <img src={src} alt={name} onError={() => setFailedSrc(src)} />;
  }
  return (
    <span aria-label={name} className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[color:var(--pods-tint-earth)] text-xs font-semibold text-[color:var(--pods-ink-earth)] [[class*='pods-seat']_&]:size-full">
      {initials}
    </span>
  );
}