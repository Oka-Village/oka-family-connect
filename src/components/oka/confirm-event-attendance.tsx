import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function ConfirmEventAttendance({ eventId, userId }: { eventId: string; userId: string }) {
  const qc = useQueryClient();
  const key = ["event", eventId, "my-attendance", userId];
  const attendance = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("event_rsvps")
        .select("participant_confirmed_at").eq("event_id", eventId).eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data?.participant_confirmed_at ?? null;
    },
  });
  const confirm = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("confirm_my_event_attendance", { _event_id: eventId });
      if (error) throw error;
      if (!data) throw new Error("Your attendance wasn't confirmed.");
      return data;
    },
    onSuccess: (confirmedAt) => {
      qc.setQueryData(key, confirmedAt);
      void qc.invalidateQueries({ queryKey: ["event", eventId] });
      toast.success("Your attendance is confirmed.");
    },
    onError: (error: Error) => toast.error(error.message),
  });
  return (
    <section aria-label="Your attendance" className="mt-6 border-t border-border pt-5">
      <p className="section-label">Your attendance</p>
      <Button className="mt-3 rounded-full" disabled={attendance.isPending || confirm.isPending || Boolean(attendance.data)}
        onClick={() => attendance.isError ? void attendance.refetch() : confirm.mutate()}>
        {attendance.data && <Check className="size-4" strokeWidth={1.5} />}
        {attendance.data ? "Attendance confirmed" : attendance.isError ? "Try again" : confirm.isPending ? "Confirming…" : "I attended"}
      </Button>
    </section>
  );
}