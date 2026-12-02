import { afterAll, beforeAll, describe, expect, it } from "vitest";
import postgres from "postgres";

// Runs the live Event Points scoring function against temporary copies of its tables,
// so no real member, event or earnings row is ever created or changed.
const url = process.env["SUPABASE_DB_URL"];
const tables = ["events", "rsvps", "snapshots", "reviews", "shares", "corrections", "actions"];

describe.skipIf(!url)("event points rules", () => {
  const sql = postgres(url ?? "", { max: 1, prepare: false });
  const host = "00000000-0000-0000-0000-0000000000a1";
  const checkedOnly = "00000000-0000-0000-0000-0000000000a2";
  const confirmed = "00000000-0000-0000-0000-0000000000a3";
  const event = "00000000-0000-0000-0000-0000000000e1";

  const points = async (user: string) => {
    const rows = await sql<{ action_type: string }[]>`SELECT action_type FROM __test_ep_actions WHERE user_id=${user} ORDER BY 1`;
    return rows.map((r) => r.action_type);
  };

  beforeAll(async () => {
    for (const t of tables) await sql.unsafe(`DROP TABLE IF EXISTS pg_temp.__test_ep_${t}`);
    await sql.unsafe(`
      CREATE TEMP TABLE __test_ep_events (id uuid PRIMARY KEY, host_id uuid, created_by uuid);
      CREATE TEMP TABLE __test_ep_rsvps (event_id uuid, user_id uuid, attended boolean, participant_confirmed_at timestamptz);
      CREATE TEMP TABLE __test_ep_snapshots (event_id uuid, user_id uuid, active_at_start boolean);
      CREATE TEMP TABLE __test_ep_reviews (event_id uuid, user_id uuid, self_attended boolean, completed boolean, rating smallint, comment text);
      CREATE TEMP TABLE __test_ep_shares (event_id uuid, user_id uuid);
      CREATE TEMP TABLE __test_ep_corrections (event_id uuid, user_id uuid, new_attended boolean, status text, reviewed_at timestamptz, created_at timestamptz DEFAULT now());
      CREATE TEMP TABLE __test_ep_actions (event_id uuid, user_id uuid, action_type text, points int);`);
    const [fn] = await sql<{ d: string }[]>`SELECT pg_get_functiondef('public.rebuild_event_point_actions'::regproc) AS d`;
    expect(fn).toBeDefined();
    const def = (fn?.d ?? "")
      .replace("public.rebuild_event_point_actions", "pg_temp.__test_ep_rebuild")
      .replace(/PERFORM public\.freeze_event_rsvp_at_start\(_event_id\);/, "")
      .replaceAll("public.event_point_actions", "pg_temp.__test_ep_actions")
      .replaceAll("public.event_rsvp_start_snapshots", "pg_temp.__test_ep_snapshots")
      .replaceAll("public.event_rsvps", "pg_temp.__test_ep_rsvps")
      .replaceAll("public.event_reviews", "pg_temp.__test_ep_reviews")
      .replaceAll("public.event_shares", "pg_temp.__test_ep_shares")
      .replaceAll("public.event_attendance_corrections", "pg_temp.__test_ep_corrections")
      .replaceAll("public.events", "pg_temp.__test_ep_events");
    expect(def).not.toContain("public.event");
    await sql.unsafe(def);
    await sql`INSERT INTO __test_ep_events VALUES (${event}, ${host}, ${host})`;
    await sql`INSERT INTO __test_ep_rsvps VALUES (${event},${host},true,now()),(${event},${checkedOnly},true,null),(${event},${confirmed},true,now())`;
    await sql`INSERT INTO __test_ep_snapshots VALUES (${event},${host},true),(${event},${checkedOnly},true),(${event},${confirmed},true)`;
    await sql`SELECT pg_temp.__test_ep_rebuild(${event}::uuid)`;
  });

  afterAll(async () => {
    for (const t of tables) await sql.unsafe(`DROP TABLE IF EXISTS pg_temp.__test_ep_${t}`);
    await sql.unsafe("DROP FUNCTION IF EXISTS pg_temp.__test_ep_rebuild(uuid)");
    await sql.end();
  });

  it("host check-in alone does not earn attend points", async () => {
    expect(await points(checkedOnly)).toEqual(["rsvp"]);
  });

  it("host check-in plus participant confirmation earns attend points", async () => {
    expect(await points(confirmed)).toEqual(["attend", "rsvp"]);
  });

  it("the host or creator earns nothing on their own event", async () => {
    expect(await points(host)).toEqual([]);
  });

  it("a pending host correction does not change points until staff approve it", async () => {
    await sql`INSERT INTO __test_ep_rsvps VALUES (${event}, ${"00000000-0000-0000-0000-0000000000a4"}, false, now())`;
    await sql`INSERT INTO __test_ep_corrections (event_id,user_id,new_attended,status) VALUES (${event}, ${"00000000-0000-0000-0000-0000000000a4"}, true, 'pending')`;
    await sql`SELECT pg_temp.__test_ep_rebuild(${event}::uuid)`;
    expect(await points("00000000-0000-0000-0000-0000000000a4")).toEqual([]);
    await sql`UPDATE __test_ep_corrections SET status='approved', reviewed_at=now()`;
    await sql`SELECT pg_temp.__test_ep_rebuild(${event}::uuid)`;
    expect(await points("00000000-0000-0000-0000-0000000000a4")).toEqual(["attend"]);
  });

  it("members cannot write reviews, shares or points directly", async () => {
    for (const t of ["event_reviews", "event_shares", "event_point_actions"]) {
      const [row] = await sql`SELECT has_table_privilege('authenticated', ${"public." + t}, 'INSERT') AS i,
        EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=${t} AND cmd IN ('INSERT','UPDATE','ALL')) AS p`;
      expect(row?.["i"] && row?.["p"]).toBeFalsy();
    }
  });

  it("non-staff correction inserts must be pending; only staff can approve", async () => {
    const rows = await sql<{ cmd: string; q: string }[]>`SELECT cmd, coalesce(with_check, qual) AS q FROM pg_policies
      WHERE schemaname='public' AND tablename='event_attendance_corrections' AND cmd IN ('INSERT','UPDATE')`;
    const insert = rows.find((r) => r.cmd === "INSERT")?.q ?? "";
    const update = rows.find((r) => r.cmd === "UPDATE")?.q ?? "";
    expect(insert).toContain("'pending'");
    expect(update).toContain("is_staff");
    expect(rows.filter((r) => r.cmd === "UPDATE").every((r) => r.q.includes("is_staff"))).toBe(true);
  });
});
