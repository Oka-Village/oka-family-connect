/**
 * Apply Riverside virtual studios migration against LOVABLE_DB_MIGRATION_URL.
 * Preflight → apply if needed → postflight + PostgREST schema reload.
 * Never prints the connection URL.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const sqlPath = join(root, "supabase", "migrations", "20261208121600_riverside_virtual_studios.sql");
const VERSION = "20261208121600";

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
    console.error("LOVABLE_DB_MIGRATION_URL is not set. Create a gitignored .env.migration with:");
    console.error("  LOVABLE_DB_MIGRATION_URL=postgresql://...");
    process.exit(1);
  }
  return url;
}

async function columnPresent(sql) {
  const [row] = await sql`
    select exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'event_locations'
        and column_name = 'meeting_platform'
    ) as present
  `;
  return row?.present === true;
}

async function recordMigration(tx) {
  const [tracked] = await tx`
    select to_regclass('supabase_migrations.schema_migrations') is not null as has_table
  `;
  if (!tracked?.has_table) return;
  const cols = await tx`
    select column_name
    from information_schema.columns
    where table_schema = 'supabase_migrations'
      and table_name = 'schema_migrations'
  `;
  const names = new Set(cols.map((c) => c.column_name));
  if (names.has("version") && names.has("name") && names.has("statements")) {
    await tx`
      insert into supabase_migrations.schema_migrations (version, name, statements)
      values (${VERSION}, 'riverside_virtual_studios', array['applied via scripts/apply-riverside-studios.mjs'])
      on conflict do nothing
    `;
    return;
  }
  if (names.has("version")) {
    await tx`
      insert into supabase_migrations.schema_migrations (version)
      values (${VERSION})
      on conflict do nothing
    `;
  }
}

async function main() {
  const url = requireUrl();
  const body = readFileSync(sqlPath, "utf8");
  if (!body.includes("meeting_platform") || !body.includes("assign_event_studio")) {
    throw new Error(`Unexpected migration file at ${sqlPath}`);
  }

  const sql = postgres(url, { max: 1, prepare: false });
  try {
    await sql`select 1 as ok`;
    const before = await columnPresent(sql);
    console.log(`meeting_platform before: ${before}`);

    if (!before) {
      await sql.begin(async (tx) => {
        await tx.unsafe(body);
        await recordMigration(tx);
      });
      console.log("migration applied");
    } else {
      console.log("migration already present; skipping apply");
    }

    const after = await columnPresent(sql);
    const [studios] = await sql`select count(*)::int as n from public.virtual_studios`;
    const [funcs] = await sql`
      select
        to_regprocedure('public.assign_event_studio(uuid)') is not null as assign_ok,
        to_regprocedure('public.release_event_studio(uuid)') is not null as release_ok,
        to_regprocedure('public.studio_slot_available(timestamptz, timestamptz, uuid)') is not null as avail_ok,
        to_regprocedure('public.get_event_host_studio_link(uuid)') is not null as host_ok
    `;
    await sql.unsafe("notify pgrst, 'reload schema'");

    console.log(`meeting_platform after: ${after}`);
    console.log(`virtual_studios count: ${studios?.n ?? 0}`);
    console.log(`rpcs: assign=${funcs.assign_ok} release=${funcs.release_ok} avail=${funcs.avail_ok} host=${funcs.host_ok}`);
    console.log("schema reload notified");

    if (!after || !funcs.assign_ok || !funcs.release_ok || !funcs.avail_ok || !funcs.host_ok) {
      process.exitCode = 1;
    }
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
