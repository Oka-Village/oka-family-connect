export type QuoteThemeArt = {
  index: number;
  slug: string;
  backgroundUrl: string;
};

const ENTRIES: readonly QuoteThemeArt[] = [
  { index: 0, slug: "open-book", backgroundUrl: "/home/quote-themes/quote-01-open-book.svg" },
  { index: 1, slug: "quote-marks", backgroundUrl: "/home/quote-themes/quote-02-quote-marks.svg" },
  { index: 2, slug: "reading-under-tree", backgroundUrl: "/home/quote-themes/quote-03-reading-under-tree.svg" },
  { index: 3, slug: "shared-words", backgroundUrl: "/home/quote-themes/quote-04-shared-words.svg" },
  { index: 4, slug: "quill", backgroundUrl: "/home/quote-themes/quote-05-quill.svg" },
];

const utcDayNumber = (d: Date) => Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 86_400_000);

/** UTC day → one of five static quote card backgrounds. */
export function getQuoteThemeArt(date = new Date()): QuoteThemeArt {
  const n = ENTRIES.length;
  return ENTRIES[((utcDayNumber(date) % n) + n) % n]!;
}
