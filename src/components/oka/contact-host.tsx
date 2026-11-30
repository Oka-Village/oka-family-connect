import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { contactMessage, smsLink, whatsappLink } from "@/lib/host-contact";

/** Renders nothing unless the server confirms the viewer may contact this host. */
export function ContactHost({ hostId, viewerId, title, kind }: { hostId: string; viewerId: string | null | undefined; title: string; kind: "home" | "skill" }) {
  const enabled = Boolean(viewerId) && viewerId !== hostId;
  const q = useQuery({
    queryKey: ["host-contact", hostId, viewerId],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("host_contact_info", { _host_id: hostId });
      if (error) return null;
      return data?.[0] ?? null;
    },
  });
  const info = q.data;
  if (!enabled || !info?.phone_digits) return null;
  const text = contactMessage(info.first_name ?? "there", title, kind);
  return (
    <div className="mb-5 grid gap-2">
      <Button asChild className="w-full rounded-full">
        <a href={whatsappLink(info.phone_digits, text)} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" strokeWidth={1.5} />Contact host</a>
      </Button>
      <a href={smsLink(info.phone_digits, text)} className="text-center text-sm text-muted-foreground hover:text-primary hover:underline">Message by iMessage / SMS</a>
    </div>
  );
}
