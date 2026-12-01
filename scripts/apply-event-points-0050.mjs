/**
 * Safe one-shot apply of Event Points v1 (0050) against LOVABLE_DB_MIGRATION_URL.
 * Preflight → single transaction → postflight. Never prints the connection URL.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const sqlPath = join(root, "drizzle", "migrations", "0050_event_points_v1.sql");

const TABLES = [
  "event_reviews",
  "event_shares",
  "event_point_actions",
  "event_attendance_corrections",
  "event_rsvp_start_snapshots",
  "facilitator_monthly_statements",
  "facilitator_statement_lines",
];

const FUNCS = [
  "upsert_provisional_event_points_statement",
  "finalize_event_points_statement",
  "rebuild_event_point_actions",
];

function loadDotEnvFile(filePath) {
  try {
    const text = readFileSync(filePath, "utf8");
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env) || !String(process.env[key] ?? "").trim()) {
        process.env[key] = value;
      }
    }
  } catch {
    // optional file
  }
}

function requireUrl() {
  loadDotEnvFile(join(root, ".env.migration"));
  loadDotEnvFile(join(root, ".env.local"));
  loadDotEnvFile(join(root, ".env"));

  const url = (process.env.LOVABLE_DB_MIGRATION_URL ?? "").trim();
  if (!url) {
    console.error(
      "LOVABLE_DB_MIGRATION_URL is not set. Create a gitignored .env.migration with one line:",
    );
    console.error('  LOVABLE_DB_MIGRATION_URL=postgresql://...');
    console.error("Then re-run: node scripts/apply-event-points-0050.mjs");
    process.exit(1);
  }
  return url;
}

async function preflight(sql) {
  await sql`select 1 as ok`;

  const deps = await sql`
    select
      to_regprocedure('public.set_updated_at()') is not null as has_set_updated_at,
      to_regprocedure('public.is_staff(uuid)') is not null as has_is_staff
  `;
  const d = deps[0];
  if (!d.has_set_updated_at || !d.has_is_staff) {
    throw new Error(
      `Preflight failed: missing dependency (set_updated_at=${d.has_set_updated_at}, is_staff=${d.has_is_staff}).`,
    );
  }

  const existing = await sql`
    select c.relname::text as name
    from unnest(${sql.array(TABLES)}::text[]) as t(name)
    join pg_class c on c.oid = to_regclass(('public.' || t.name)::text)
  `;
  if (existing.length > 0) {
    const names = existing.map((r) => r.name).join(", ");
    throw new Error(
      `Preflight aborted: Event Points table(s) already exist (${names}). Refusing partial/duplicate apply.`,
    );
  }

  console.log("Preflight OK: connected, deps present, no Event Points tables yet.");
}

async function applyTxn(sql, migrationBody) {
  // One transaction: any error rolls back the whole 0050 apply.
  await sql.begin(async (tx) => {
    await tx.unsafe(migrationBody);
  });
  console.log("Apply OK: 0050 committed in one transaction.");
}

async function postflight(sql) {
  const missingTables = await sql`
    select t.name
    from unnest(${sql.array(TABLES)}::text[]) as t(name)
    where to_regclass(('public.' || t.name)::text) is null
  `;
  if (missingTables.length > 0) {
    throw new Error(
      `Postflight failed: missing tables ${missingTables.map((r) => r.name).join(", ")}`,
    );
  }

  const missingFuncs = await sql`
    select f.name
    from unnest(${sql.array(FUNCS)}::text[]) as f(name)
    where not exists (
      select 1 from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = f.name
    )
  `;
  if (missingFuncs.length > 0) {
    throw new Error(
      `Postflight failed: missing functions ${missingFuncs.map((r) => r.name).join(", ")}`,
    );
  }

  try {
    await sql.unsafe(`NOTIFY pgrst, 'reload schema'`);
    console.log("Notified PostgREST to reload schema.");
  } catch (err) {
    console.warn("PostgREST notify skipped:", err instanceof Error ? err.message : err);
  }

  console.log("Postflight OK: tables + RPCs present.");
  console.log(
    "Next (manual): Open Accounting → Event points → Refresh provisional per Bangkok month. Do not Finalize until the review window.",
  );
}

async function main() {
  const url = requireUrl();
  const migrationBody = readFileSync(sqlPath, "utf8");
  if (!migrationBody.includes("facilitator_monthly_statements")) {
    throw new Error(`Unexpected migration file at ${sqlPath}`);
  }

  const sql = postgres(url, {
    max: 1,
    // Never log connection string via postgres debug
    onnotice: () => {},
  });

  try {
    await preflight(sql);
    await applyTxn(sql, migrationBody);
    await postflight(sql);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error("Safe 0050 apply failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
