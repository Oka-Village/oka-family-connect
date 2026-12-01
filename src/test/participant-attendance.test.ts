import { afterAll, beforeAll, describe, expect, it } from "vitest";
import postgres from "postgres";

// Exercise the live database functions on temporary fixtures, never real RSVPs.
const url = process.env["SUPABASE_DB_URL"];
describe.skipIf(!url)("participant-confirmed attendance", () => {
  const sql = postgres(url ?? "", { max: 1, prepare: false });
  const member = "00000000-0000-0000-0000-000000000001";
  const another = "00000000-0000-0000-0000-000000000002";
  const host = "00000000-0000-0000-0000-000000000003";
  const event = "00000000-0000-0000-0000-000000000010";

  beforeAll(async () => {
    for (const table of ["test_attendance_rsvps", "test_attendance_events", "test_attendance_suspensions", "test_attendance_contributions", "test_attendance_guard"]) {
      await sql.unsafe(`DROP TABLE IF EXISTS pg_temp.${table}`);
    }
    await sql.unsafe(`CREATE TEMP TABLE test_attendance_events (id uuid PRIMARY KEY, host_id uuid, created_by uuid, status text, starts_at timestamptz, ends_at timestamptz);
      CREATE TEMP TABLE test_attendance_rsvps (event_id uuid, user_id uuid, status text, attended boolean, participant_confirmed_at timestamptz);
      CREATE TEMP TABLE test_attendance_suspensions (user_id uuid);
      CREATE TEMP TABLE test_attendance_contributions (event_id uuid PRIMARY KEY, host_id uuid, base_points integer, verified_attendees integer, updated_at timestamptz);
      CREATE TEMP TABLE test_attendance_guard (LIKE test_attendance_rsvps)`);
    const functions = await sql<{ name: string; definition: string }[]>`
      SELECT proname AS name, pg_get_functiondef(oid) AS definition FROM pg_proc
      WHERE pronamespace='public'::regnamespace AND proname IN
      ('confirm_my_event_attendance', 'sync_event_contributions', 'event_rsvps_confirmation_guard')`;
    expect(functions).toHaveLength(3);
    for (const fn of functions) {
      const definition = fn.definition
        .replace(`public.${fn.name}`, `pg_temp.test_${fn.name}`)
        .replaceAll("public.event_rsvps", "pg_temp.test_attendance_rsvps")
        .replaceAll("public.events", "pg_temp.test_attendance_events")
        .replaceAll("public.member_suspensions", "pg_temp.test_attendance_suspensions")
        .replaceAll("public.event_contributions", "pg_temp.test_attendance_contributions")
        .replaceAll("auth.uid()", "current_setting('test.participant')::uuid");
      await sql.unsafe(definition);
    }
    await sql.unsafe(`CREATE TRIGGER fixture_guard BEFORE INSERT OR UPDATE ON test_attendance_guard
      FOR EACH ROW EXECUTE FUNCTION pg_temp.test_event_rsvps_confirmation_guard()`);
    await sql`INSERT INTO test_attendance_events VALUES (${event}, ${host}, ${host}, 'completed', now()-interval '2 hours', now()-interval '1 hour')`;
    await sql`INSERT INTO test_attendance_rsvps VALUES (${event},${member},'going',true,null),(${event},${another},'going',true,null),(${event},${host},'going',true,null)`;
    await sql`INSERT INTO test_attendance_guard VALUES (${event},${member},'going',false,null)`;
    await sql`SELECT set_config('test.participant', ${member}, false)`;
  });
  afterAll(async () => {
    for (const table of ["test_attendance_rsvps", "test_attendance_events", "test_attendance_suspensions", "test_attendance_contributions", "test_attendance_guard"]) {
      await sql.unsafe(`DROP TABLE IF EXISTS pg_temp.${table}`);
    }
    await sql.end();
  });
  it("does not count host check-ins without participant confirmation", async () => {
    await sql`SELECT pg_temp.test_sync_event_contributions()`;
    const [row] = await sql`SELECT verified_attendees FROM test_attendance_contributions`;
    expect(row?.['verified_attendees']).toBe(0);
  });
  it("confirms only the caller's own RSVP and persists an idempotent timestamp", async () => {
    const [first] = await sql`SELECT pg_temp.test_confirm_my_event_attendance(${event}::uuid) AS confirmed`;
    const [second] = await sql`SELECT pg_temp.test_confirm_my_event_attendance(${event}::uuid) AS confirmed`;
    expect(first?.['confirmed']).toBeInstanceOf(Date);
    expect(second?.['confirmed']).toEqual(first?.['confirmed']);
    const [other] = await sql`SELECT participant_confirmed_at FROM test_attendance_rsvps WHERE user_id=${another}`;
    expect(other?.['participant_confirmed_at']).toBeNull();
  });
  it("counts exactly one self-confirmed attendee, not the two other host check-ins", async () => {
    await sql`SELECT pg_temp.test_sync_event_contributions()`;
    const [row] = await sql`SELECT verified_attendees FROM test_attendance_contributions`;
    expect(row?.['verified_attendees']).toBe(1);
  });
  it("blocks confirming attendance for a future event", async () => {
    await sql`UPDATE test_attendance_events SET ends_at=now()+interval '1 day'`;
    try {
      await expect(sql`SELECT pg_temp.test_confirm_my_event_attendance(${event}::uuid)`).rejects.toMatchObject({ code: "42501" });
    } finally { await sql`UPDATE test_attendance_events SET ends_at=now()-interval '1 hour'`; }
  });
  it("blocks host self-confirmation", async () => {
    await sql`SELECT set_config('test.participant', ${host}, false)`;
    try {
      await expect(sql`SELECT pg_temp.test_confirm_my_event_attendance(${event}::uuid)`).rejects.toMatchObject({ code: "42501" });
    } finally { await sql`SELECT set_config('test.participant', ${member}, false)`; }
  });
  it("blocks direct confirmation timestamp writes, even from check-in controls", async () => {
    await expect(sql`UPDATE test_attendance_guard SET participant_confirmed_at=now()`).rejects.toMatchObject({ code: "42501" });
  });
  it("blocks transferring another person's RSVP confirmation", async () => {
    await expect(sql`UPDATE test_attendance_guard SET user_id=${another}`).rejects.toMatchObject({ code: "42501" });
  });
  it("does not count a cancelled RSVP even after self-confirmation", async () => {
    await sql`UPDATE test_attendance_rsvps SET status='cancelled' WHERE user_id=${member}`;
    await sql`SELECT pg_temp.test_sync_event_contributions()`;
    const [row] = await sql`SELECT verified_attendees FROM test_attendance_contributions`;
    expect(row?.['verified_attendees']).toBe(0);
  });
});