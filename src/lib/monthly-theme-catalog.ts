export type MonthlyThemeEntry = {
  month: number;
  slug: string;
  title: string;
  body: string;
  backgroundUrl: string;
};

const ENTRIES: readonly MonthlyThemeEntry[] = [
  {
    month: 1,
    slug: "presence",
    title: "Presence",
    body: "A month to slow down and be fully here, together.",
    backgroundUrl: "/home/monthly-themes/month-01-presence.svg",
  },
  {
    month: 2,
    slug: "appreciation",
    title: "Appreciation",
    body: "A month to notice the good that already holds us.",
    backgroundUrl: "/home/monthly-themes/month-02-appreciation.svg",
  },
  {
    month: 3,
    slug: "challenges-and-courage",
    title: "Challenges and courage",
    body: "A month to meet what is hard, one brave step at a time.",
    backgroundUrl: "/home/monthly-themes/month-03-challenges-and-courage.svg",
  },
  {
    month: 4,
    slug: "habits-and-consistency",
    title: "Habits and consistency",
    body: "A month to keep small promises, day after day.",
    backgroundUrl: "/home/monthly-themes/month-04-habits-and-consistency.svg",
  },
  {
    month: 5,
    slug: "health-and-rest",
    title: "Health and rest",
    body: "A month to care for the body and protect our rest.",
    backgroundUrl: "/home/monthly-themes/month-05-health-and-rest.svg",
  },
  {
    month: 6,
    slug: "reflection-and-self-awareness",
    title: "Reflection and self awareness",
    body: "A month to look inward with curiosity, not judgment.",
    backgroundUrl: "/home/monthly-themes/month-06-reflection-and-self-awareness.svg",
  },
  {
    month: 7,
    slug: "growth-and-learning",
    title: "Growth and learning",
    body: "A month to stay a beginner and grow at our own pace.",
    backgroundUrl: "/home/monthly-themes/month-07-growth-and-learning.svg",
  },
  {
    month: 8,
    slug: "connection-and-community",
    title: "Connection and community",
    body: "A month to welcome, listen and lean on each other.",
    backgroundUrl: "/home/monthly-themes/month-08-connection-and-community.svg",
  },
  {
    month: 9,
    slug: "creativity-and-contribution",
    title: "Creativity and contribution",
    body: "A month to follow our curiosity and share what we make.",
    backgroundUrl: "/home/monthly-themes/month-09-creativity-and-contribution.svg",
  },
  {
    month: 10,
    slug: "purpose-and-meaningful-work",
    title: "Purpose and meaningful work",
    body: "A month to live and work closer to what truly matters.",
    backgroundUrl: "/home/monthly-themes/month-10-purpose-and-meaningful-work.svg",
  },
  {
    month: 11,
    slug: "acceptance-and-letting-go",
    title: "Acceptance and letting go",
    body: "A month to hold gently what is here and let the rest go.",
    backgroundUrl: "/home/monthly-themes/month-11-acceptance-and-letting-go.svg",
  },
  {
    month: 12,
    slug: "hope-and-renewal",
    title: "Hope and renewal",
    body: "A month to begin again, gently and full of hope.",
    backgroundUrl: "/home/monthly-themes/month-12-hope-and-renewal.svg",
  },
];

/** Calendar month (1–12) → static banner art, title, and month line. */
export function getMonthlyTheme(date = new Date()): MonthlyThemeEntry {
  return ENTRIES[date.getMonth()]!;
}
