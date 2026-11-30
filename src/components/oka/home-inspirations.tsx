import { Skeleton } from "@/components/ui/skeleton";
import { useTodayReminder } from "@/lib/daily-reminders";
import { dailyQuote } from "@/lib/home-content";
import { FULL_ACCESS_OPENS_AT } from "@/lib/member-access";
import { getMonthlyTheme } from "@/lib/monthly-theme-catalog";
import { getQuoteThemeArt } from "@/lib/quote-theme-catalog";
import { getReminderThemeArt } from "@/lib/reminder-theme-catalog";
import { useTheme } from "@/lib/themes";
import { getWeeklyThemeArt } from "@/lib/weekly-theme-catalog";

const cardArtStyle = (backgroundUrl: string) => ({
  backgroundImage: `url(${backgroundUrl})`,
  backgroundSize: "cover" as const,
  backgroundPosition: "right center",
  backgroundRepeat: "no-repeat" as const,
});

function MonthlyThemeBanner() {
  const { data } = useTheme("month");
  const month = getMonthlyTheme();
  const daysUntilOpen = Math.max(0, Math.ceil((Date.parse(FULL_ACCESS_OPENS_AT) - Date.now()) / 86_400_000));
  const label = `This month · ${data?.title?.trim() || month.title}`;
  const body = data?.body?.trim() || month.body;

  return (
    <section
      className="hidden overflow-hidden rounded-3xl bg-[#E5F0E7] p-6 md:flex sm:flex-row sm:items-center sm:gap-8"
      style={{
        backgroundImage: `url(${month.backgroundUrl})`,
        backgroundSize: "cover",
        backgroundPosition: "right center",
        backgroundRepeat: "no-repeat",
      }}
    >
      <div className="sm:max-w-xs sm:border-r sm:border-sand sm:pr-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-sage-ink">{label}</p>
        <p className="mt-2 text-sm text-sage-ink">{body}</p>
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
  const art = getQuoteThemeArt();
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-3xl bg-[#FBF3E4] p-6 md:p-8" style={cardArtStyle(art.backgroundUrl)}>
      <p className="section-label">Quote of the Day</p>
      <p className="mt-5 max-w-[24ch] flex-1 font-serif text-[22px] italic leading-[1.35] text-foreground md:text-[26px]">“{quote}”</p>
      <p className="mt-4 text-sm text-muted-foreground">— {author}</p>
    </article>
  );
}

function DailyReminderCard() {
  const custom = useTheme("day");
  const plan = useTodayReminder();
  const art = getReminderThemeArt();
  const isLoading = custom.isLoading || (!custom.data && plan.isLoading);
  const isError = custom.isError && plan.isError;
  const text = custom.data?.body?.trim() || custom.data?.title?.trim() || plan.data?.body?.trim() || null;
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-3xl bg-[#FBEDE4] p-6 md:p-8" style={cardArtStyle(art.backgroundUrl)}>
      <p className="section-label">Daily Reminder</p>
      {isLoading ? (
        <div className="mt-5 flex flex-col gap-3">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-2/3" />
        </div>
      ) : text ? (
        <p className="mt-5 max-w-[44ch] flex-1 font-serif text-[22px] italic leading-[1.35] text-foreground md:text-[26px]">“{text}”</p>
      ) : (
        <p className="mt-4 max-w-[44ch] font-serif text-xl italic text-muted-foreground">
          {isError ? "The reminder couldn't load just now." : "No reminder for today yet. Something gentle is on its way."}
        </p>
      )}
    </article>
  );
}

function WeeklyThemeCard() {
  const custom = useTheme("week");
  const plan = useTodayReminder();
  const art = getWeeklyThemeArt();
  const isLoading = custom.isLoading || (!custom.data && plan.isLoading);
  const isError = custom.isError && plan.isError;
  const data = custom.data
    ? { title: custom.data.title, body: custom.data.body }
    : plan.data
      ? { title: plan.data.week_title, body: null as string | null }
      : null;
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-3xl bg-[#E5F0E7] p-6 md:p-8" style={cardArtStyle(art.backgroundUrl)}>
      <p className="section-label">Weekly Theme</p>
      {isLoading ? (
        <div className="mt-5 flex flex-col gap-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-full max-w-140" />
        </div>
      ) : data ? (
        <>
          <h3 className="mt-5 max-w-[18ch] font-serif text-[28px] leading-tight text-foreground md:text-[32px]">{data.title}</h3>
          {data.body ? <p className="mt-3 max-w-[28ch] text-sm leading-relaxed text-muted-foreground md:text-[15px]">{data.body}</p> : null}
        </>
      ) : (
        <p className="mt-4 max-w-[28ch] font-serif text-xl italic text-muted-foreground">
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
