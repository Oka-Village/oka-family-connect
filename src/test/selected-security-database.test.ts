import { afterAll, beforeAll, describe, expect, it } from "vitest";
import postgres from "postgres";

const databaseUrl = process.env["SUPABASE_DB_URL"];
const owner = "11111111-1111-1111-1111-111111111111";
const other = "22222222-2222-2222-2222-222222222222";
const admin = "33333333-3333-3333-3333-333333333333";
const eventPhoto = `${owner}/events/cover.jpg`;
const housePhoto = `${owner}/houses/cover.jpg`;
const privatePhoto = `${other}/private.jpg`;

describe.skipIf(!databaseUrl)("live selected security rules against isolated fixtures", () => {
  const sql = postgres(databaseUrl ?? "", { max: 1, prepare: false });
  beforeAll(async () => {
    await sql.unsafe(`
      DROP TABLE IF EXISTS pg_temp.image_objects, pg_temp.events, pg_temp.houses, pg_temp.profiles, pg_temp.member_suspensions;
      CREATE TEMP TABLE image_objects (bucket_id text,name text,owner_id text);
      CREATE TEMP TABLE events (id uuid,status text,photo_url text,photo_owner_id uuid,host_id uuid,created_by uuid);
      CREATE TEMP TABLE houses (id uuid,status text,photos text[],photo_owners jsonb,owner_id uuid);
      CREATE TEMP TABLE profiles (id uuid,photo_url text,trial_started_at timestamptz,trial_ends_at timestamptz);
      CREATE TEMP TABLE member_suspensions (user_id uuid);
      CREATE OR REPLACE FUNCTION pg_temp.is_staff(_id uuid) RETURNS boolean LANGUAGE sql AS 'SELECT _id = ''${admin}''::uuid';
    `);
    for (const name of ["caller_is_not_suspended", "listing_photo_ownership_guard", "can_read_public_event_image", "authorized_public_avatar_paths", "has_trial_access"]) {
      const [row] = await sql<{ definition: string }[]>`SELECT pg_get_functiondef(oid) AS definition FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname=${name}`;
      if (!row) throw new Error(`Missing live function ${name}`);
      let body = row.definition
        .replace(/public\./g, "pg_temp.")
        .replace(/storage\.objects/g, "pg_temp.image_objects")
        .replace(/auth\.uid\(\)/g, "nullif(current_setting('test.caller', true),'')::uuid")
        .replace(/auth\.role\(\)/g, "current_setting('test.role', true)");
      await sql.unsafe(body);
    }
    await sql.unsafe(`CREATE TRIGGER ownership BEFORE INSERT OR UPDATE ON events FOR EACH ROW EXECUTE FUNCTION pg_temp.listing_photo_ownership_guard();
      CREATE TRIGGER ownership BEFORE INSERT OR UPDATE ON houses FOR EACH ROW EXECUTE FUNCTION pg_temp.listing_photo_ownership_guard();`);
    await sql`SELECT set_config('test.caller', ${owner}, false),set_config('test.role','authenticated',false)`;
    await sql`INSERT INTO image_objects VALUES ('avatars',${eventPhoto},${owner}),('avatars',${housePhoto},${owner}),('avatars',${privatePhoto},${other}),('avatars',${`${owner}/events/originals/cover.jpg`},${owner}),('avatars',${`${admin}/events/admin.jpg`},${admin})`;
    await sql`INSERT INTO events VALUES (${owner},'published',${eventPhoto},null,${owner},${owner})`;
    await sql`INSERT INTO houses VALUES (${owner},'published',ARRAY[${housePhoto}], '{}',${owner})`;
    await sql`INSERT INTO profiles VALUES (${owner},null,now(),null),(${other},null,now(),null)`;
  });
  afterAll(async () => {
    await sql.unsafe("DROP TABLE IF EXISTS pg_temp.image_objects, pg_temp.events, pg_temp.houses, pg_temp.profiles, pg_temp.member_suspensions");
    await sql.end();
  });

  async function caller(id: string, role = "authenticated") {
    await sql`SELECT set_config('test.caller',${id},false),set_config('test.role',${role},false)`;
  }
  async function approved(paths: string[]) {
    const [row] = await sql<{ paths: string[] }[]>`SELECT pg_temp.authorized_public_avatar_paths(${sql.array(paths)}::text[]) AS paths`;
    return row?.paths;
  }
  it("keeps legitimate event and home photos available", async () => {
    expect((await approved([eventPhoto, housePhoto]))?.sort()).toEqual([eventPhoto, housePhoto].sort());
  });
  it("blocks replacing an event cover with a different member's private file", async () => {
    await expect(sql`UPDATE events SET photo_url=${privatePhoto}`).rejects.toMatchObject({ code: "42501" });
  });
  it("blocks replacing home photos with a different member's private file", async () => {
    await expect(sql`UPDATE houses SET photos=ARRAY[${privatePhoto}]`).rejects.toMatchObject({ code: "42501" });
  });
  it("blocks exposing the uploader's private original", async () => {
    await expect(sql`UPDATE events SET photo_url=${`${owner}/events/originals/cover.jpg`}`).rejects.toMatchObject({ code: "42501" });
    expect(await approved([`${owner}/events/originals/cover.jpg`])).toEqual([]);
  });
  it("blocks a member attaching an administrator's event upload", async () => {
    await expect(sql`UPDATE events SET photo_url=${`${admin}/events/admin.jpg`}`).rejects.toMatchObject({ code: "42501" });
  });
  it("preserves an active admin's own uploaded replacement on another member's event", async () => {
    await caller(admin);
    await sql`UPDATE events SET photo_url=${`${admin}/events/admin.jpg`}`;
    expect(await approved([`${admin}/events/admin.jpg`])).toEqual([`${admin}/events/admin.jpg`]);
    await sql`UPDATE events SET photo_url=${eventPhoto}`;
    await caller(owner);
  });
  it("does not allow direct provenance tampering", async () => {
    await sql`UPDATE events SET photo_owner_id=${other}`;
    const [row] = await sql<{ photo_owner_id: string }[]>`SELECT photo_owner_id FROM events`;
    expect(row?.photo_owner_id).toBe(owner);
  });
  it("does not sign unpublished event photos", async () => {
    await sql`UPDATE events SET status='unpublished'`;
    expect(await approved([eventPhoto])).toEqual([]);
    await sql`UPDATE events SET status='published'`;
  });
  it("blocks null caller and null creator ownership checks", async () => {
    await caller("");
    await expect(sql`INSERT INTO events VALUES (${other},'published',${eventPhoto},null,null,null)`).rejects.toMatchObject({ code: "42501" });
    await caller(owner);
  });
  it("denies a suspended admin and allows the same admin after suspension is removed", async () => {
    await caller(admin);
    await sql`INSERT INTO member_suspensions VALUES (${admin})`;
    const [blocked] = await sql<{ allowed: boolean }[]>`SELECT pg_temp.caller_is_not_suspended() AS allowed`;
    expect(blocked?.allowed).toBe(false);
    await sql`DELETE FROM member_suspensions WHERE user_id=${admin}`;
    const [active] = await sql<{ allowed: boolean }[]>`SELECT pg_temp.caller_is_not_suspended() AS allowed`;
    expect(active?.allowed).toBe(true);
    await caller(owner);
  });
  it("keeps own active trial lookup working", async () => {
    const [row] = await sql<{ allowed: boolean }[]>`SELECT pg_temp.has_trial_access(${owner}) AS allowed`;
    expect(row?.allowed).toBe(true);
  });
  it("hides another member's active trial from an ordinary member", async () => {
    const [row] = await sql<{ allowed: boolean }[]>`SELECT pg_temp.has_trial_access(${other}) AS allowed`;
    expect(row?.allowed).toBe(false);
  });
  it("preserves staff trial checks but blocks suspended staff", async () => {
    await caller(admin);
    const [active] = await sql<{ allowed: boolean }[]>`SELECT pg_temp.has_trial_access(${other}) AS allowed`;
    expect(active?.allowed).toBe(true);
    await sql`INSERT INTO member_suspensions VALUES (${admin})`;
    const [blocked] = await sql<{ allowed: boolean }[]>`SELECT pg_temp.has_trial_access(${other}) AS allowed`;
    expect(blocked?.allowed).toBe(false);
    await sql`DELETE FROM member_suspensions WHERE user_id=${admin}`;
    await caller(owner);
  });
  it("verifies the live event update suspension policy is restrictive", async () => {
    const [row] = await sql<{ permissive: string; qual: string; with_check: string }[]>`SELECT permissive,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename='events' AND policyname='events_active_caller_update'`;
    expect(row?.permissive).toBe("RESTRICTIVE");
    expect(row?.qual).toContain("caller_is_not_suspended");
    expect(row?.with_check).toContain("caller_is_not_suspended");
  });
});