import { afterAll, beforeAll, describe, expect, it } from "vitest";
import postgres from "postgres";

// Execute the live guard body and policy predicate against temporary fixtures.
// No real member records are changed. Full authenticated API checks are separate.
const databaseUrl = process.env["SUPABASE_DB_URL"];
describe.skipIf(!databaseUrl)("live financial permission rules", () => {
  const sql = postgres(databaseUrl ?? "", { max: 1, prepare: false });
  let earningsPredicate = "";
  const owner = "00000000-0000-0000-0000-000000000001";
  const other = "00000000-0000-0000-0000-000000000002";

  beforeAll(async () => {
    const [guard] = await sql<{ definition: string }[]>`
      SELECT pg_get_functiondef(oid) AS definition FROM pg_proc
      WHERE oid = 'public.affiliates_financial_fields_guard()'::regprocedure`;
    if (!guard) throw new Error("Affiliate financial guard missing");
    // Replace only the protected role lookup with a controlled fixture role;
    // the sandbox role cannot execute the live protected has_role helper.
    const temporaryGuard = guard.definition
      .replace("public.affiliates_financial_fields_guard()", "pg_temp.test_affiliate_guard()")
      .replace("public.has_role(auth.uid(), 'admin')", "current_setting('test.is_admin')::boolean");
    await sql.unsafe("DROP TABLE IF EXISTS pg_temp.affiliate_permission_fixture");
    await sql.unsafe(`CREATE TEMP TABLE affiliate_permission_fixture
      (id uuid, user_id uuid, invite_code text, commission_pct numeric,
       status text, created_at timestamptz, display_name text)`);
    await sql.unsafe(temporaryGuard);
    await sql.unsafe(`CREATE TRIGGER fixture_guard BEFORE UPDATE ON affiliate_permission_fixture
      FOR EACH ROW EXECUTE FUNCTION pg_temp.test_affiliate_guard()`);
    await sql`INSERT INTO affiliate_permission_fixture
      VALUES (${owner}, ${owner}, 'TEST', 50, 'active', now(), 'Test')`;
    const [policy] = await sql<{ with_check: string }[]>`
      SELECT with_check FROM pg_policies WHERE schemaname = 'public'
      AND tablename = 'member_earnings_ledger'
      AND policyname = 'member_earnings_ledger_insert_admin_manual'`;
    if (!policy) throw new Error("Manual earnings policy missing");
    earningsPredicate = policy.with_check
      .replace(/has_role\(\s*\(\s*SELECT auth.uid\(\) AS uid\),\s*'admin'::text\) AS has_role/g, "is_admin")
      .replace(/auth.uid\(\)/g, "caller_id");
    // Fail rather than accidentally exercising an uncontrolled helper.
    if (earningsPredicate.includes("has_role") || earningsPredicate.includes("auth.uid")) {
      throw new Error("Unexpected live earnings policy shape");
    }
  });

  afterAll(async () => {
    await sql.unsafe("DROP TABLE IF EXISTS pg_temp.affiliate_permission_fixture");
    await sql.end();
  });

  async function role(admin: boolean) {
    await sql`SELECT set_config('test.is_admin', ${String(admin)}, false)`;
  }
  async function earningsAllowed(admin: boolean, userId: string, kind: string) {
    const [result] = await sql.unsafe<{ allowed: boolean }[]>(
      `SELECT (${earningsPredicate}) AS allowed FROM
       (SELECT $1::boolean AS is_admin, $2::uuid AS caller_id,
        $3::uuid AS user_id, $4::text AS kind) fixture`,
      [admin, owner, userId, kind],
    );
    return result?.allowed;
  }

  it("blocks a member increasing their commission from 50 to 100", async () => {
    await role(false);
    await expect(sql`UPDATE affiliate_permission_fixture SET commission_pct = 100`).rejects.toMatchObject({ code: "42501" });
  });
  it("blocks a member pausing their own affiliate", async () => {
    await role(false);
    await expect(sql`UPDATE affiliate_permission_fixture SET status = 'paused'`).rejects.toMatchObject({ code: "42501" });
  });
  it("allows a member to edit their display name", async () => {
    await role(false);
    const rows = await sql`UPDATE affiliate_permission_fixture SET display_name = 'Updated' RETURNING display_name`;
    expect(rows[0]?.['display_name']).toBe("Updated");
  });
  it("preserves admin commission changes including their own affiliate", async () => {
    await role(true);
    const rows = await sql`UPDATE affiliate_permission_fixture SET commission_pct = 60 RETURNING commission_pct`;
    expect(Number(rows[0]?.['commission_pct'])).toBe(60);
  });
  it("preserves admin pause and resume", async () => {
    await role(true);
    const paused = await sql`UPDATE affiliate_permission_fixture SET status = 'paused' RETURNING status`;
    expect(paused[0]?.['status']).toBe("paused");
    const active = await sql`UPDATE affiliate_permission_fixture SET status = 'active' RETURNING status`;
    expect(active[0]?.['status']).toBe("active");
  });
  it("blocks an admin adding manual credit to their own monetary earnings", async () => {
    expect(await earningsAllowed(true, owner, "credit")).toBe(false);
  });
  it("preserves an admin adding manual earnings to another member", async () => {
    expect(await earningsAllowed(true, other, "credit")).toBe(true);
  });
  it("blocks non-admin manual earnings writes", async () => {
    expect(await earningsAllowed(false, other, "credit")).toBe(false);
  });
  it("keeps automated referral writes outside the manual admin policy", async () => {
    expect(await earningsAllowed(true, other, "referral")).toBe(false);
  });
});