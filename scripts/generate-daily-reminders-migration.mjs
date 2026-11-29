import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const content = fs.readFileSync(path.join(process.env.TEMP || "/tmp", "oka-theme-doc-content.txt"), "utf8");
const lines = content.split(/\r?\n/);

const weekTitles = {};
for (const line of lines) {
  const m = line.match(/^Week (\d+):\s*(.+)$/);
  if (m) weekTitles[Number(m[1])] = m[2].trim();
}

const monthTitles = {};
for (const line of lines) {
  const m = line.match(/^Month (\d+)\s*[\u00b7\u2014\u2013\-]\s*(.+)$/);
  if (m) monthTitles[Number(m[1])] = m[2].trim();
}

const days = [];
for (let i = 0; i < lines.length; i++) {
  const dm = lines[i].match(/^Day (\d+)$/);
  if (!dm) continue;
  const dayNum = Number(dm[1]);
  const raw = lines[i + 1] || "";
  const hm = raw.match(/^Month (\d+):\s*(.+?)\s*[\u00b7\u2014\u2013\-]\s*Weekly focus (\d+):\s*(.+)$/);
  if (!hm) throw new Error(`parse fail day ${dayNum}: ${raw}`);
  const monthNumber = Number(hm[1]);
  const monthTitle = hm[2].trim();
  const weekNumber = Number(hm[3]);
  const rest = hm[4];
  const weekTitle = weekTitles[weekNumber];
  if (!weekTitle || !rest.startsWith(weekTitle)) {
    throw new Error(`week fail day ${dayNum}: expected "${weekTitle}" in "${rest.slice(0, 80)}"`);
  }
  const body = rest.slice(weekTitle.length).trim();
  const d = new Date(Date.UTC(2026, 0, dayNum));
  if (d.getUTCFullYear() !== 2026) throw new Error(`year overflow day ${dayNum}`);
  const month_day = `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  days.push({ dayNum, month_day, monthNumber, monthTitle, weekNumber, weekTitle, body });
}

if (days.length !== 365) throw new Error(`expected 365 days, got ${days.length}`);
if (days[0].month_day !== "01-01" || days[364].month_day !== "12-31") {
  throw new Error(`date map wrong: ${days[0].month_day} … ${days[364].month_day}`);
}

const esc = (s) => `'${s.replace(/'/g, "''")}'`;

const tableSql = `-- Daily reminders from One World Family Annual Theme and Reminder Plan.
-- Day 001 = 2026-01-01; lookup by month_day so the plan repeats each year. No 02-29 row.
CREATE TABLE public.daily_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_number int NOT NULL CHECK (day_number BETWEEN 1 AND 365),
  month_day text NOT NULL CHECK (month_day ~ '^\\d{2}-\\d{2}$'),
  month_number int NOT NULL CHECK (month_number BETWEEN 1 AND 12),
  month_title text NOT NULL,
  week_number int NOT NULL CHECK (week_number BETWEEN 1 AND 52),
  week_title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (day_number),
  UNIQUE (month_day)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_reminders TO authenticated;
GRANT ALL ON public.daily_reminders TO service_role;
ALTER TABLE public.daily_reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read daily reminders" ON public.daily_reminders FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins insert daily reminders" ON public.daily_reminders FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update daily reminders" ON public.daily_reminders FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete daily reminders" ON public.daily_reminders FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY paid_member_content_read ON public.daily_reminders AS RESTRICTIVE FOR SELECT TO authenticated USING (public.has_member_payment_access());
`;

const values = days
  .map(
    (d) =>
      `(${d.dayNum}, ${esc(d.month_day)}, ${d.monthNumber}, ${esc(d.monthTitle)}, ${d.weekNumber}, ${esc(d.weekTitle)}, ${esc(d.body)})`,
  )
  .join(",\n");

const themeValues = Object.entries(monthTitles)
  .map(([n, t]) => `('month', '2026-${String(n).padStart(2, "0")}', ${esc(t)}, NULL)`)
  .join(",\n");

const seedSql = `
INSERT INTO public.daily_reminders (day_number, month_day, month_number, month_title, week_number, week_title, body)
VALUES
${values};

INSERT INTO public.themes (kind, period_key, title, body)
VALUES
${themeValues}
ON CONFLICT (kind, period_key) DO UPDATE SET title = EXCLUDED.title, updated_at = now();
`;

const out = path.join(root, "drizzle", "migrations", "0036_daily_reminders.sql");
fs.writeFileSync(out, tableSql + seedSql, "utf8");
console.log("wrote", out, "bytes", fs.statSync(out).size);
