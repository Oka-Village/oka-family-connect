import { useCallback, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { ensureActiveInviteCode } from "./affiliate-code";

/** Shared per-account cache; database uniqueness also protects across tabs. */
export function useEnsureInviteCode(userId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: ["affiliate", "my-code", userId],
    enabled: Boolean(userId) && enabled,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      if (!userId) throw new Error("Sign in to share this event.");
      return ensureActiveInviteCode({
        read: async () => {
          const { data, error } = await supabase.from("affiliates").select("invite_code,status").eq("user_id", userId).maybeSingle();
          if (error) throw error;
          return data;
        },
        activate: async () => {
          const { error } = await supabase.rpc("activate_affiliate");
          if (error) throw error;
        },
      });
    },
  });
}

/** localStorage key that carries an invite code through the Google sign-in round-trip. */
export const INVITE_KEY = "oka_invite_code";

export function saveInviteCode(code: string) {
  try { localStorage.setItem(INVITE_KEY, code.trim().toUpperCase().slice(0, 32)); } catch { /* storage blocked */ }
}

export function formatCents(cents: number) {
  return (cents / 100).toLocaleString(undefined, { style: "currency", currency: "USD" });
}

/**
 * After sign-in, claim a stored invite code once. The database decides whether it
 * counts (new member, not self, not already referred); we only report the outcome.
 */
const SIGNUP_ANNOUNCED_KEY = "oka_signup_announced";

/** Call only after onboarding saves the member's name; the server also verifies completion. */
export function announceSignupOnce() {
  try {
    if (sessionStorage.getItem(SIGNUP_ANNOUNCED_KEY)) return;
    sessionStorage.setItem(SIGNUP_ANNOUNCED_KEY, "1");
  } catch { return; }
  void import("@/lib/community-alerts.functions").then(({ announceMySignup }) => announceMySignup()).catch(() => undefined);
}

export const EVENT_REF_KEY = "oka_event_ref";

/** Claims an invitation without announcing the signup before the profile is complete. */
export function useClaimInvite(enabled: boolean) {
  const qc = useQueryClient();
  const claiming = useRef<Promise<void> | null>(null);
  const claim = useCallback(() => {
    if (claiming.current) return claiming.current;
    claiming.current = (async () => {
      let code: string | null = null;
      try { code = localStorage.getItem(INVITE_KEY); } catch { return; }
      if (!code) return;
      const { data, error } = await supabase.rpc("claim_referral", { _code: code });
      if (error) {
        claiming.current = null; // keep the code and retry on the next visit or profile save
        return;
      }
      try { localStorage.removeItem(INVITE_KEY); } catch { /* ignore */ }
      if (data === "claimed") {
        toast.success("Welcome — you joined through a friend's invitation");
        void qc.invalidateQueries({ queryKey: ["affiliate"] });
      }
    })();
    return claiming.current;
  }, [qc]);

  useEffect(() => {
    if (enabled) void claim();
  }, [enabled, claim]);

  return claim;
}

