import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

export type DailyReminder = {
  id: string;
  day_number: number;
  month_day: string;
  month_number: number;
  month_title: string;
  week_number: number;
  week_title: string;
  body: string;
};

const pad = (n: number) => String(n).padStart(2, "0");

/** Calendar month-day key for the annual plan. Feb 29 falls back to 02-28 (no leap-day row). */
export function monthDayKey(d: Date = new Date()) {
  const month = d.getMonth() + 1;
  const day = d.getDate();
  if (month === 2 && day === 29) return "02-28";
  return `${pad(month)}-${pad(day)}`;
}

export async function fetchTodayReminder(d: Date = new Date()): Promise<DailyReminder | null> {
  const key = monthDayKey(d);
  const { data, error } = await (supabase as unknown as SupabaseClient)
    .from("daily_reminders")
    .select("id, day_number, month_day, month_number, month_title, week_number, week_title, body")
    .eq("month_day", key)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export function useTodayReminder(d?: Date) {
  const key = monthDayKey(d ?? new Date());
  return useQuery({
    queryKey: ["daily-reminder", key],
    queryFn: () => fetchTodayReminder(d ?? new Date()),
    staleTime: 30 * 60_000,
  });
}
