/**
 * Apply pending drizzle/migrations SQL files to the local Supabase Postgres.
 * Localhost/127.0.0.1 only. Skips journal entries already recorded in
 * drizzle.__drizzle_migrations (by created_at = journal.when). Already-applied
 * objects from supabase migrations are tolerated and recorded as applied.
 *
 * Usage:
 *   node scripts/apply-local-drizzle.mjs
 *   node scripts/apply-local-drizzle.mjs --db-url postgresql://postgres:postgres@127.0.0.1:55002/postgres
 */
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const DEFAULT_DB = "postgresql://postgres:postgres@127.0.0.1:55002/postgres";
const JOURNAL_PATH = join(root, "drizzle", "migrations", "meta", "_journal.json");
const MIGRATIONS_DIR = join(root, "drizzle", "migrations");

/** Postgres SQLSTATEs that mean the migration content is already present. */
const ALREADY_APPLIED = new Set([
  "42P07", // duplicate_table
  "42710", // duplicate_object
  "42701", // duplicate_column
  "42723", // duplicate_function
  "42P16", // invalid_table_definition (sometimes used for existing constraints)
  "23505", // unique_violation (e.g. duplicate policy/index name races)
]);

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
    // optional
  }
}

function resolveDbUrl() {
  loadDotEnvFile(join(root, ".env.migration"));
  loadDotEnvFile(join(root, ".env.local"));
  loadDotEnvFile(join(root, ".env"));
  if (process.argv.includes("--db-url")) {
    return process.argv[process.argv.indexOf("--db-url") + 1];
  }
  return (
    process.env.LOCAL_DB_URL?.trim() ||
    process.env.LOVABLE_DB_MIGRATION_URL?.trim() ||
    DEFAULT_DB
  );
}

function assertLocalDbUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Invalid DB URL.`);
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error(
      `Refusing non-local host "${host}". This script is local-only.`,
    );
  }
}

function fileHash(sqlText) {
  return createHash("sha256").update(sqlText).digest("hex");
}

function isAlreadyAppliedError(error) {
  const code = error?.code ?? error?.cause?.code;
  if (code && ALREADY_APPLIED.has(String(code))) return true;
  const message = String(error?.message ?? error ?? "").toLowerCase();
  return (
    message.includes("already exists") ||
    message.includes("duplicate key") ||
    message.includes("conflict")
  );
}

async function ensureMigrationsTable(sql) {
  await sql`create schema if not exists drizzle`;
  await sql`
    create table if not exists drizzle.__drizzle_migrations (
      id serial primary key,
      hash text not null,
      created_at bigint
    )
  `;
}

async function main() {
  const url = resolveDbUrl();
  assertLocalDbUrl(url);

  if (!existsSync(JOURNAL_PATH)) {
    throw new Error(`Missing journal at ${JOURNAL_PATH}`);
  }
  const journal = JSON.parse(readFileSync(JOURNAL_PATH, "utf8"));
  const entries = Array.isArray(journal.entries) ? journal.entries : [];

  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  let applied = 0;
  let skipped = 0;
  let tolerated = 0;

  try {
    await sql`select 1 as ok`;
    await ensureMigrationsTable(sql);

    const rows = await sql`select created_at from drizzle.__drizzle_migrations`;
    const done = new Set(
      rows
        .map((r) => (r.created_at == null ? null : String(r.created_at)))
        .filter(Boolean),
    );

    for (const entry of entries) {
      const when = String(entry.when);
      const tag = entry.tag;
      if (!tag) continue;
      if (done.has(when)) {
        skipped += 1;
        continue;
      }

      const filePath = join(MIGRATIONS_DIR, `${tag}.sql`);
      if (!existsSync(filePath)) {
        throw new Error(`Missing migration file for journal tag ${tag}: ${filePath}`);
      }
      const body = readFileSync(filePath, "utf8");
      const hash = fileHash(body);

      try {
        await sql.begin(async (tx) => {
          await tx.unsafe(body);
          await tx`
            insert into drizzle.__drizzle_migrations (hash, created_at)
            values (${hash}, ${Number(entry.when)})
          `;
        });
        applied += 1;
        done.add(when);
        console.log(`applied ${tag}`);
      } catch (error) {
        if (!isAlreadyAppliedError(error)) {
          console.error(`Failed on ${tag}:`, error?.message ?? error);
          throw error;
        }
        await sql`
          insert into drizzle.__drizzle_migrations (hash, created_at)
          values (${hash}, ${Number(entry.when)})
        `;
        tolerated += 1;
        done.add(when);
        console.log(`already-present ${tag} (recorded)`);
      }
    }

    await sql.unsafe("notify pgrst, 'reload schema'");
    console.log(
      JSON.stringify({
        applied,
        skipped,
        tolerated,
        totalJournal: entries.length,
        message: "Local drizzle migrations synced",
      }),
    );
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
