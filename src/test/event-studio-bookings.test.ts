import { afterAll, beforeAll, describe, expect, it } from "vitest";
import postgres from "postgres";

// Exercise studio booking exclusion and assign/release against temporary fixtures.
const url = process.env["SUPABASE_DB_URL"];
describe.skipIf(!url)("event studio bookings", () => {
  const sql = postgres(url ?? "", { max: 1, prepare: false });
  const host = "00000000-0000-0000-0000-000000000101";
  const studios = [
    "00000000-0000-0000-0000-000000000201",
    "00000000-0000-0000-0000-000000000202",
    "00000000-0000-0000-0000-000000000203",
    "00000000-0000-0000-0000-000000000204",
    "00000000-0000-0000-0000-000000000205",
  ] as const;
  const events = [
    "00000000-0000-0000-0000-000000000301",
    "00000000-0000-0000-0000-000000000302",
    "00000000-0000-0000-0000-000000000303",
    "00000000-0000-0000-0000-000000000304",
    "00000000-0000-0000-0000-000000000305",
    "00000000-0000-0000-0000-000000000306",
  ] as const;
  const start = "2026-06-01T14:00:00+00";
  const end = "2026-06-01T15:00:00+00";
  const adjacentEnd = "2026-06-01T16:00:00+00";

  beforeAll(async () => {
    await sql.unsafe(`CREATE EXTENSION IF NOT EXISTS btree_gist`);
    for (const table of ["test_studio_bookings", "test_studio_locations", "test_studio_events", "test_studios"]) {
      await sql.unsafe(`DROP TABLE IF EXISTS pg_temp.${table} CASCADE`);
    }
    await sql.unsafe(`
      CREATE TEMP TABLE test_studios (
        id uuid PRIMARY KEY,
        name text NOT NULL,
        guest_link text NOT NULL,
        host_link text NOT NULL,
        is_active boolean NOT NULL DEFAULT true,
        display_order integer NOT NULL
      );
      CREATE TEMP TABLE test_studio_events (
        id uuid PRIMARY KEY,
        host_id uuid,
        created_by uuid,
        format text NOT NULL,
        starts_at timestamptz NOT NULL,
        ends_at timestamptz
      );
      CREATE TEMP TABLE test_studio_locations (
        event_id uuid PRIMARY KEY,
        meeting_link text,
        meeting_platform text
      );
      CREATE TEMP TABLE test_studio_bookings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id uuid NOT NULL UNIQUE,
        studio_id uuid NOT NULL REFERENCES test_studios(id),
        starts_at timestamptz NOT NULL,
        ends_at timestamptz NOT NULL,
        CONSTRAINT test_studio_bookings_no_overlap EXCLUDE USING gist (
          studio_id WITH =,
          tstzrange(starts_at, ends_at, '[)') WITH &&
        )
      );
    `);

    for (const [i, id] of studios.entries()) {
      await sql`INSERT INTO test_studios VALUES (
        ${id},
        ${`Studio ${i + 1}`},
        ${`https://riverside.com/studio/oka-studio-${i + 1}/guest`},
        ${`https://riverside.com/studio/oka-studio-${i + 1}?t=host`},
        true,
        ${i + 1}
      )`;
    }
    for (const id of events) {
      await sql`INSERT INTO test_studio_events VALUES (${id}, ${host}, ${host}, 'virtual', ${start}, ${end})`;
    }

    await sql.unsafe(`
      CREATE OR REPLACE FUNCTION pg_temp.test_assign_event_studio(p_event_id uuid)
      RETURNS TABLE (studio_id uuid, studio_name text)
      LANGUAGE plpgsql AS $$
      DECLARE
        ev record;
        slot_start timestamptz;
        slot_end timestamptz;
        studio record;
      BEGIN
        SELECT e.id, e.starts_at, e.ends_at, e.format INTO ev FROM test_studio_events e WHERE e.id = p_event_id;
        IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
        slot_start := ev.starts_at;
        slot_end := coalesce(ev.ends_at, ev.starts_at + interval '2 hours');
        DELETE FROM test_studio_bookings WHERE event_id = p_event_id;
        FOR studio IN
          SELECT s.id, s.name, s.guest_link FROM test_studios s WHERE s.is_active ORDER BY s.display_order, s.name
        LOOP
          BEGIN
            INSERT INTO test_studio_bookings (event_id, studio_id, starts_at, ends_at)
            VALUES (p_event_id, studio.id, slot_start, slot_end);
            INSERT INTO test_studio_locations (event_id, meeting_link, meeting_platform)
            VALUES (p_event_id, studio.guest_link, 'riverside')
            ON CONFLICT (event_id) DO UPDATE
              SET meeting_link = excluded.meeting_link, meeting_platform = 'riverside';
            studio_id := studio.id;
            studio_name := studio.name;
            RETURN NEXT;
            RETURN;
          EXCEPTION WHEN exclusion_violation THEN
            CONTINUE;
          END;
        END LOOP;
        RAISE EXCEPTION 'ALL_STUDIOS_BOOKED';
      END;
      $$;

      CREATE OR REPLACE FUNCTION pg_temp.test_release_event_studio(p_event_id uuid)
      RETURNS void LANGUAGE plpgsql AS $$
      BEGIN
        DELETE FROM test_studio_bookings WHERE event_id = p_event_id;
      END;
      $$;
    `);
  });

  afterAll(async () => {
    for (const table of ["test_studio_bookings", "test_studio_locations", "test_studio_events", "test_studios"]) {
      await sql.unsafe(`DROP TABLE IF EXISTS pg_temp.${table} CASCADE`);
    }
    await sql.end();
  });

  it("allows adjacent half-open ranges on the same studio", async () => {
    const adjacentEvent = "00000000-0000-0000-0000-000000000399";
    await sql`INSERT INTO test_studio_events VALUES (${adjacentEvent}, ${host}, ${host}, 'virtual', ${end}, ${adjacentEnd})`;
    await sql`INSERT INTO test_studio_bookings (event_id, studio_id, starts_at, ends_at)
      VALUES (${events[0]}, ${studios[0]}, ${start}, ${end})`;
    await expect(
      sql`INSERT INTO test_studio_bookings (event_id, studio_id, starts_at, ends_at)
        VALUES (${adjacentEvent}, ${studios[0]}, ${end}, ${adjacentEnd})`,
    ).resolves.toBeTruthy();
    await sql`DELETE FROM test_studio_bookings WHERE event_id IN (${events[0]}, ${adjacentEvent})`;
    await sql`DELETE FROM test_studio_events WHERE id = ${adjacentEvent}`;
  });

  it("books five overlapping events and rejects a sixth", async () => {
    for (const id of events.slice(0, 5)) {
      const [row] = await sql`SELECT * FROM pg_temp.test_assign_event_studio(${id}::uuid)`;
      expect(row?.["studio_id"]).toBeTruthy();
    }
    await expect(sql`SELECT * FROM pg_temp.test_assign_event_studio(${events[5]}::uuid)`).rejects.toThrow(/ALL_STUDIOS_BOOKED/);
  });

  it("re-assigns when the event time changes", async () => {
    const eventId = events[0]!;
    const laterStart = "2026-06-01T18:00:00+00";
    const laterEnd = "2026-06-01T19:00:00+00";
    await sql`UPDATE test_studio_events SET starts_at = ${laterStart}, ends_at = ${laterEnd} WHERE id = ${eventId}`;
    const [before] = await sql`SELECT starts_at, ends_at FROM test_studio_bookings WHERE event_id = ${eventId}`;
    expect(before?.["starts_at"]).not.toEqual(new Date(laterStart));
    const [assigned] = await sql`SELECT * FROM pg_temp.test_assign_event_studio(${eventId}::uuid)`;
    expect(assigned?.["studio_id"]).toBeTruthy();
    const [after] = await sql`SELECT starts_at, ends_at FROM test_studio_bookings WHERE event_id = ${eventId}`;
    expect(new Date(after?.["starts_at"] as string).toISOString()).toBe(new Date(laterStart).toISOString());
    expect(new Date(after?.["ends_at"] as string).toISOString()).toBe(new Date(laterEnd).toISOString());
  });

  it("releases a booking so another event can take the studio", async () => {
    const eventId = events[1]!;
    await sql`SELECT pg_temp.test_release_event_studio(${eventId}::uuid)`;
    const [count] = await sql`SELECT count(*)::int AS n FROM test_studio_bookings WHERE event_id = ${eventId}`;
    expect(count?.["n"]).toBe(0);
    const [assigned] = await sql`SELECT * FROM pg_temp.test_assign_event_studio(${events[5]}::uuid)`;
    expect(assigned?.["studio_id"]).toBeTruthy();
  });
});
