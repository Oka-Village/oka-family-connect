import { weekKey } from "@/lib/themes";

export type WeeklyThemeArt = {
  index: number;
  slug: string;
  backgroundUrl: string;
};

const ENTRIES: readonly WeeklyThemeArt[] = [
  { index: 0, slug: "seven-days", backgroundUrl: "/home/weekly-themes/weekly-01-seven-days.svg" },
  { index: 1, slug: "guiding-star", backgroundUrl: "/home/weekly-themes/weekly-02-guiding-star.svg" },
  { index: 2, slug: "tending-a-sprout", backgroundUrl: "/home/weekly-themes/weekly-03-tending-a-sprout.svg" },
  { index: 3, slug: "lantern", backgroundUrl: "/home/weekly-themes/weekly-04-lantern.svg" },
  { index: 4, slug: "path-home", backgroundUrl: "/home/weekly-themes/weekly-05-path-home.svg" },
];

/** ISO week → one of five static weekly card backgrounds. */
export function getWeeklyThemeArt(date = new Date()): WeeklyThemeArt {
  const week = Number(weekKey(date).split("-")[1]);
  const n = ENTRIES.length;
  return ENTRIES[(((week - 1) % n) + n) % n]!;
}
