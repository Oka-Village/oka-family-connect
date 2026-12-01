export type ReminderThemeArt = {
  index: number;
  slug: string;
  backgroundUrl: string;
};

const ENTRIES: readonly ReminderThemeArt[] = [
  { index: 0, slug: "sunrise", backgroundUrl: "/home/reminder-themes/reminder-01-sunrise.svg" },
  { index: 1, slug: "tea", backgroundUrl: "/home/reminder-themes/reminder-02-tea.svg" },
  { index: 2, slug: "letter", backgroundUrl: "/home/reminder-themes/reminder-03-letter.svg" },
  { index: 3, slug: "breathe", backgroundUrl: "/home/reminder-themes/reminder-04-breathe.svg" },
  { index: 4, slug: "evening-moon", backgroundUrl: "/home/reminder-themes/reminder-05-evening-moon.svg" },
];

const utcDayNumber = (d: Date) => Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 86_400_000);

/** UTC day → one of five static reminder card backgrounds. */
export function getReminderThemeArt(date = new Date()): ReminderThemeArt {
  const n = ENTRIES.length;
  return ENTRIES[((utcDayNumber(date) % n) + n) % n]!;
}
