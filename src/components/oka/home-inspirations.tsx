import { Skeleton } from "@/components/ui/skeleton";
import { useTodayReminder } from "@/lib/daily-reminders";
import { dailyQuote } from "@/lib/home-content";
import { FULL_ACCESS_OPENS_AT } from "@/lib/member-access";
import { currentKey, periodLabel, useTheme } from "@/lib/themes";

function MonthlyThemeBanner() {
  const { data, isLoading, isError } = useTheme("month");
  const daysUntilOpen = Math.max(0, Math.ceil((Date.parse(FULL_ACCESS_OPENS_AT) - Date.now()) / 86_400_000));
  const label = data?.title
    ? `This month · ${data.title}`
    : `This month · ${periodLabel("month", currentKey("month"))}`;

  return (
    <section className="hidden flex-col gap-4 rounded-3xl bg-sage-light/40 p-6 md:flex sm:flex-row sm:items-center sm:gap-8">
      <div className="sm:max-w-xs sm:border-r sm:border-sand sm:pr-8">
        {isLoading ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3 w-40 bg-sage/20" />
            <Skeleton className="h-4 w-56 bg-sage/20" />
          </div>
        ) : (
          <>
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-sage-ink">{label}</p>
            <p className="mt-2 text-sm text-sage-ink">
              {data?.body
                ? data.body
                : isError
                  ? "The theme couldn't load just now."
                  : "Something gentle is on its way."}
            </p>
          </>
        )}
      </div>
      <p className="text-sage-ink">
        <span className="font-number text-5xl font-light text-sage">{daysUntilOpen}</span>
        <span className="ml-3 text-sm">days until the whole home opens on December 1</span>
      </p>
    </section>
  );
}

function QuoteOfDay() {
  const { quote, author } = dailyQuote();
  return (
    <article className="surface-card flex h-full flex-col p-6 md:p-8">
      <p className="section-label">Quote of the Day</p>
      <p className="mt-5 flex-1 font-serif text-[22px] italic leading-[1.35] text-foreground md:text-[26px]">“{quote}”</p>
      <p className="mt-4 text-sm text-muted-foreground">— {author}</p>
    </article>
  );
}

function DailyReminderCard() {
  const custom = useTheme("day");
  const plan = useTodayReminder();
  const isLoading = custom.isLoading || (!custom.data && plan.isLoading);
  const isError = custom.isError && plan.isError;
  const text = custom.data?.body?.trim() || custom.data?.title?.trim() || plan.data?.body?.trim() || null;
  return (
    <article className="surface-card flex h-full flex-col p-6 md:p-8">
      <p className="section-label">Daily Reminder</p>
      {isLoading ? (
        <div className="mt-5 flex flex-col gap-3">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-2/3" />
        </div>
      ) : text ? (
        <p className="mt-5 flex-1 font-serif text-[22px] italic leading-[1.35] text-foreground md:text-[26px]">“{text}”</p>
      ) : (
        <p className="mt-4 font-serif text-xl italic text-muted-foreground">
          {isError ? "The reminder couldn't load just now." : "No reminder for today yet. Something gentle is on its way."}
        </p>
      )}
    </article>
  );
}

function WeeklyThemeCard() {
  const custom = useTheme("week");
  const plan = useTodayReminder();
  const isLoading = custom.isLoading || (!custom.data && plan.isLoading);
  const isError = custom.isError && plan.isError;
  const data = custom.data
    ? { title: custom.data.title, body: custom.data.body }
    : plan.data
      ? { title: plan.data.week_title, body: null as string | null }
      : null;
  return (
    <article className="surface-card flex h-full flex-col p-6 md:p-8">
      <p className="section-label">Weekly Theme</p>
      {isLoading ? (
        <div className="mt-5 flex flex-col gap-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-full max-w-140" />
        </div>
      ) : data ? (
        <>
          <h3 className="mt-5 font-serif text-[28px] leading-tight text-foreground md:text-[32px]">{data.title}</h3>
          {data.body ? <p className="mt-3 text-sm leading-relaxed text-muted-foreground md:text-[15px]">{data.body}</p> : null}
        </>
      ) : (
        <p className="mt-4 font-serif text-xl italic text-muted-foreground">
          {isError ? "The theme couldn't load just now." : "No theme set for this week yet. Something gentle is on its way."}
        </p>
      )}
    </article>
  );
}

/** Daily quote plus custom themes with yearly-plan reminder fallbacks. */
export function HomeInspirations() {
  return (
    <section aria-label="Today's inspirations" className="flex flex-col gap-8 md:gap-10">
      <MonthlyThemeBanner />
      <div className="grid gap-4 md:grid-cols-2">
        <QuoteOfDay />
        <WeeklyThemeCard />
      </div>
      <DailyReminderCard />
    </section>
  );
}
