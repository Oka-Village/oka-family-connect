import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { normalizePhone } from "@/lib/host-contact";

export function ContactSettings({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const key = ["my-contact-settings", userId];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("member_contact_settings").select("phone_digits, contact_opt_in").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const saved = q.data?.phone_digits ?? null;
  const optIn = q.data?.contact_opt_in ?? false;
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setPhone(saved ? `+${saved}` : ""); }, [saved]);

  async function write(next: { phone_digits: string | null; contact_opt_in: boolean }) {
    setBusy(true);
    const { error } = await supabase.from("member_contact_settings").upsert({ user_id: userId, ...next });
    setBusy(false);
    if (error) { toast.error("That didn't work. Please try again."); return false; }
    await qc.invalidateQueries({ queryKey: key });
    return true;
  }

  async function savePhone() {
    const trimmed = phone.trim();
    if (!trimmed) { if (await write({ phone_digits: null, contact_opt_in: false })) toast.success("Number removed"); return; }
    const digits = normalizePhone(trimmed);
    if (!digits) { toast.error("Enter your number in international format, e.g. +1 415 555 0123"); return; }
    if (await write({ phone_digits: digits, contact_opt_in: optIn })) toast.success("Number saved");
  }

  const dirty = (normalizePhone(phone) ?? phone.trim()) !== (saved ?? "");
  return (
    <section className="surface-card mt-8 space-y-5 p-6 md:p-8">
      <div>
        <p className="section-label">Contact</p>
        <p className="mt-2 text-sm text-muted-foreground">Your number stays private. It is never shown on your profile or listings.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Input aria-label="Phone number" type="tel" inputMode="tel" placeholder="+1 415 555 0123" maxLength={25} value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 rounded-2xl border-0 bg-cream-deep px-4 shadow-none focus-visible:ring-sage" />
        <Button variant="outline" className="rounded-full" disabled={busy || !dirty} onClick={() => void savePhone()}>Save number</Button>
      </div>
      <label className="flex items-center justify-between gap-4">
        <span className="min-w-0 text-sm text-foreground">Let approved members contact me on WhatsApp / iMessage</span>
        <Switch checked={optIn} disabled={busy || !saved} onCheckedChange={(v) => void write({ phone_digits: saved, contact_opt_in: v })} className="shrink-0" />
      </label>
      {!saved && <p className="text-xs text-muted-foreground">Save a valid number to turn this on.</p>}
    </section>
  );
}
