import { describe, expect, it } from "vitest";

import {
  accountingMonthId,
  allocateFacilitatorPool,
  buildMonthStatement,
  collapseMemberSignals,
  creditEventToFacilitators,
  EVENT_POINTS_CUTOVER_MONTH,
  EVENT_POINTS_RULES,
  eventPoolShareCents,
  facilitatorPoolCents,
  isEventPointsCutoverMonth,
  isReviewWindowOpen,
  isEventReviewOpen,
  pointsActionLabels,
  reviewWindowClosesAt,
  scoreMemberEvent,
  scoreReviewResponse,
  summarizeEventPoints,
  validateReviewResponse,
  type EventEligibility,
  type MemberEventSignals,
} from "./event-points";

const host = "host-a";
const member = "member-1";

function baseSignals(overrides: Partial<MemberEventSignals> = {}): MemberEventSignals {
  return {
    eventId: "evt-1",
    memberId: member,
    rsvp: false,
    attended: false,
    completed: false,
    rating: null,
    writtenReview: false,
    shared: false,
    ...overrides,
  };
}

function baseEvent(overrides: Partial<EventEligibility> = {}): EventEligibility {
  return {
    id: "evt-1",
    title: "Morning Circle",
    endsAt: "2026-11-15T10:00:00.000Z",
    status: "completed",
    hostId: host,
    ...overrides,
  };
}

describe("scoreMemberEvent", () => {
  it("awards RSVP-only as 1 point", () => {
    const score = scoreMemberEvent(baseSignals({ rsvp: true }), { creditedFacilitatorIds: [host] });
    expect(score.totalPoints).toBe(1);
    expect(score.pointsByAction.rsvp).toBe(1);
  });

  it("scores RSVP + attend + complete + written 5-star + share as 15", () => {
    const score = scoreMemberEvent(
      baseSignals({
        rsvp: true,
        attended: true,
        completed: true,
        rating: 5,
        writtenReview: true,
        shared: true,
      }),
      { creditedFacilitatorIds: [host] },
    );
    expect(score.totalPoints).toBe(15);
    expect(score.capped).toBe(false);
  });

  it("scores RSVP + attend + complete + written 5-star without share as 14", () => {
    const score = scoreMemberEvent(
      baseSignals({
        rsvp: true,
        attended: true,
        completed: true,
        rating: 5,
        writtenReview: true,
      }),
      { creditedFacilitatorIds: [host] },
    );
    expect(score.totalPoints).toBe(14);
  });

  it("awards written 1-star as 1 review point (stars − 1 = 0 + written 1)", () => {
    const score = scoreMemberEvent(
      baseSignals({ attended: true, rating: 1, writtenReview: true }),
      { creditedFacilitatorIds: [host] },
    );
    expect(score.pointsByAction.rating).toBe(0);
    expect(score.pointsByAction.writtenReview).toBe(1);
    expect(score.totalPoints).toBe(5); // attend 4 + written 1
  });

  it("allows walk-in attendance without RSVP", () => {
    const score = scoreMemberEvent(
      baseSignals({ attended: true, completed: true, rating: 4, writtenReview: true }),
      { creditedFacilitatorIds: [host] },
    );
    expect(score.pointsByAction.rsvp).toBe(0);
    expect(score.totalPoints).toBe(4 + 4 + 3 + 1);
  });

  it("zeros host and co-host actions", () => {
    const score = scoreMemberEvent(
      baseSignals({
        memberId: host,
        rsvp: true,
        attended: true,
        completed: true,
        rating: 5,
        writtenReview: true,
        shared: true,
      }),
      { creditedFacilitatorIds: [host, "co-host"] },
    );
    expect(score.totalPoints).toBe(0);
  });

  it("counts rating and written review without host check-in, but not completion", () => {
    const score = scoreMemberEvent(
      baseSignals({ rsvp: true, completed: true, rating: 5, writtenReview: true }),
      { creditedFacilitatorIds: [host] },
    );
    expect(score.pointsByAction.attend).toBe(0);
    expect(score.pointsByAction.complete).toBe(0);
    expect(score.pointsByAction.rating).toBe(4);
    expect(score.pointsByAction.writtenReview).toBe(1);
    expect(score.totalPoints).toBe(6); // rsvp 1 + rating 4 + written 1
  });
});

describe("collapseMemberSignals", () => {
  it("keeps one row per member per event so edits replace", () => {
    const collapsed = collapseMemberSignals([
      baseSignals({ rating: 3, writtenReview: false, attended: true }),
      baseSignals({ rating: 5, writtenReview: true, attended: true }),
    ]);
    expect(collapsed).toHaveLength(1);
    expect(collapsed[0]?.rating).toBe(5);
    expect(collapsed[0]?.writtenReview).toBe(true);
  });
});

describe("accountingMonthId", () => {
  it("assigns Bangkok month from event end", () => {
    // 2026-11-30 20:00 UTC = 2026-12-01 03:00 Bangkok → December
    expect(accountingMonthId("2026-11-30T20:00:00.000Z")).toBe("2026-12");
    // 2026-11-30 10:00 UTC = 2026-11-30 17:00 Bangkok → November
    expect(accountingMonthId("2026-11-30T10:00:00.000Z")).toBe("2026-11");
  });
});

describe("facilitatorPoolCents", () => {
  it("takes 25% floored in cents", () => {
    expect(facilitatorPoolCents(1_000_000)).toBe(250_000);
    expect(facilitatorPoolCents(101)).toBe(25);
  });
});

describe("eventPoolShareCents", () => {
  it("attributes pool dollars to one event by its points share", () => {
    expect(eventPoolShareCents(250_000, 180, 1_200)).toBe(37_500);
    expect(eventPoolShareCents(10_000, 80, 100)).toBe(8_000);
  });

  it("returns zero when pool or points are empty", () => {
    expect(eventPoolShareCents(250_000, 0, 1_200)).toBe(0);
    expect(eventPoolShareCents(250_000, 180, 0)).toBe(0);
    expect(eventPoolShareCents(0, 180, 1_200)).toBe(0);
  });
});

describe("allocateFacilitatorPool", () => {
  it("matches the sample month dollar splits", () => {
    const { allocations, undistributedCents } = allocateFacilitatorPool(250_000, [
      { facilitatorId: "A", points: 480 },
      { facilitatorId: "B", points: 360 },
      { facilitatorId: "C", points: 240 },
      { facilitatorId: "D", points: 120 },
    ]);
    expect(undistributedCents).toBe(0);
    expect(allocations.reduce((sum, row) => sum + row.allocatedCents, 0)).toBe(250_000);
    const byId = Object.fromEntries(allocations.map((row) => [row.facilitatorId, row.allocatedCents]));
    expect(byId['A']).toBe(100_000);
    expect(byId['B']).toBe(75_000);
    expect(byId['C']).toBe(50_000);
    expect(byId['D']).toBe(25_000);
  });

  it("records the full pool as undistributed when points are zero", () => {
    const { allocations, undistributedCents } = allocateFacilitatorPool(250_000, []);
    expect(allocations).toEqual([]);
    expect(undistributedCents).toBe(250_000);
  });

  it("assigns leftover cents by largest remainder with stable id ties", () => {
    const { allocations } = allocateFacilitatorPool(100, [
      { facilitatorId: "b", points: 1 },
      { facilitatorId: "a", points: 1 },
      { facilitatorId: "c", points: 1 },
    ]);
    expect(allocations.reduce((sum, row) => sum + row.allocatedCents, 0)).toBe(100);
    // 100/3 = 33.333… → floors 33 each (99), leftover 1 → highest remainder tie → lowest id "a"
    const byId = Object.fromEntries(allocations.map((row) => [row.facilitatorId, row.allocatedCents]));
    expect(byId['a']).toBe(34);
    expect(byId['b']).toBe(33);
    expect(byId['c']).toBe(33);
  });
});

describe("creditEventToFacilitators", () => {
  it("applies an explicit 75/25 co-host split", () => {
    const event = baseEvent({
      hostShares: [
        { facilitatorId: "A", shareBps: 7500 },
        { facilitatorId: "B", shareBps: 2500 },
      ],
    });
    const totals = summarizeEventPoints(event, [
      baseSignals({
        rsvp: true,
        attended: true,
        completed: true,
        rating: 5,
        writtenReview: true,
        shared: true,
      }),
    ]);
    expect(totals.totalEventPoints).toBe(15);
    const credits = creditEventToFacilitators(totals, event);
    expect(credits).toEqual([
      { facilitatorId: "A", points: 11, eventId: "evt-1", shareBps: 7500 },
      { facilitatorId: "B", points: 4, eventId: "evt-1", shareBps: 2500 },
    ]);
  });
});

describe("summarizeEventPoints", () => {
  it("excludes canceled events", () => {
    const totals = summarizeEventPoints(baseEvent({ status: "cancelled" }), [
      baseSignals({ rsvp: true, attended: true }),
    ]);
    expect(totals.eligible).toBe(false);
    expect(totals.totalEventPoints).toBe(0);
  });

  it("ignores duplicate share rows via collapse", () => {
    const totals = summarizeEventPoints(baseEvent(), [
      baseSignals({ shared: true }),
      baseSignals({ shared: true }),
    ]);
    expect(totals.uniqueSharers).toBe(1);
    expect(totals.pointsByAction.share).toBe(1);
  });
});

describe("review response helpers", () => {
  it("requires a rating when a written comment is present", () => {
    expect(
      validateReviewResponse({
        eventId: "evt-1",
        memberId: member,
        selfReportedAttended: true,
        completed: true,
        rating: null,
        comment: "Thanks",
        shared: false,
        rsvp: true,
      }),
    ).toMatch(/star rating/i);
  });

  it("scores attend/complete only after verified attendance; rating from self-report", () => {
    const response = {
      eventId: "evt-1",
      memberId: member,
      selfReportedAttended: true,
      completed: true,
      rating: 5,
      comment: "Great",
      shared: false,
      rsvp: true,
    };
    // RSVP (1) + rating 5→4 + written (1) without host check-in
    const unverified = scoreReviewResponse(response, { verifiedAttended: false, creditedFacilitatorIds: [host] });
    expect(unverified.totalPoints).toBe(6);
    const verified = scoreReviewResponse(response, { verifiedAttended: true, creditedFacilitatorIds: [host] });
    expect(verified.totalPoints).toBe(14);
  });
});

describe("buildMonthStatement", () => {
  it("builds the example month with 1,200 points and a $2,500 pool", () => {
    const events: EventEligibility[] = [
      { id: "e-a1", title: "A1", endsAt: "2026-11-05T10:00:00.000Z", status: "completed", hostId: "A" },
      { id: "e-a2", title: "A2", endsAt: "2026-11-08T10:00:00.000Z", status: "completed", hostId: "A" },
      { id: "e-a3", title: "A3", endsAt: "2026-11-12T10:00:00.000Z", status: "completed", hostId: "A" },
      { id: "e-a4", title: "A4", endsAt: "2026-11-20T10:00:00.000Z", status: "completed", hostId: "A" },
      { id: "e-b1", title: "B1", endsAt: "2026-11-06T10:00:00.000Z", status: "completed", hostId: "B" },
      { id: "e-b2", title: "B2", endsAt: "2026-11-18T10:00:00.000Z", status: "completed", hostId: "B" },
      { id: "e-c1", title: "C1", endsAt: "2026-11-07T10:00:00.000Z", status: "completed", hostId: "C" },
      { id: "e-c2", title: "C2", endsAt: "2026-11-14T10:00:00.000Z", status: "completed", hostId: "C" },
      { id: "e-c3", title: "C3", endsAt: "2026-11-22T10:00:00.000Z", status: "completed", hostId: "C" },
      { id: "e-d1", title: "D1", endsAt: "2026-11-09T10:00:00.000Z", status: "completed", hostId: "D" },
    ];

    // Each full 15-point member contributes; craft counts: A 32, B 24, C 16, D 8 members of 15 pts
    // 32*15=480, 24*15=360, 16*15=240, 8*15=120
    const signals: MemberEventSignals[] = [];
    const plan: { eventId: string; count: number }[] = [
      { eventId: "e-a1", count: 8 },
      { eventId: "e-a2", count: 8 },
      { eventId: "e-a3", count: 8 },
      { eventId: "e-a4", count: 8 },
      { eventId: "e-b1", count: 12 },
      { eventId: "e-b2", count: 12 },
      { eventId: "e-c1", count: 6 },
      { eventId: "e-c2", count: 5 },
      { eventId: "e-c3", count: 5 },
      { eventId: "e-d1", count: 8 },
    ];
    for (const { eventId, count } of plan) {
      for (let i = 0; i < count; i += 1) {
        signals.push(
          baseSignals({
            eventId,
            memberId: `${eventId}-m${i}`,
            rsvp: true,
            attended: true,
            completed: true,
            rating: 5,
            writtenReview: true,
            shared: true,
          }),
        );
      }
    }

    const statement = buildMonthStatement({
      monthId: "2026-11",
      events,
      memberSignals: signals,
      eligibleRevenueCents: 1_000_000,
      status: "finalized",
      updatedAt: "2026-12-08T00:00:00.000Z",
    });

    expect(statement.eligibleEventCount).toBe(10);
    expect(statement.totalEventPoints).toBe(1_200);
    expect(statement.facilitatorPoolCents).toBe(250_000);
    expect(statement.undistributedCents).toBe(0);
    expect(statement.leaderFacilitatorIds).toEqual(["A"]);
    expect(statement.rulesVersion).toBe(EVENT_POINTS_RULES.version);

    const byId = Object.fromEntries(statement.allocations.map((row) => [row.facilitatorId, row]));
    expect(byId['A']?.points).toBe(480);
    expect(byId['A']?.allocatedCents).toBe(100_000);
    expect(byId['B']?.points).toBe(360);
    expect(byId['B']?.allocatedCents).toBe(75_000);
    expect(byId['C']?.points).toBe(240);
    expect(byId['C']?.allocatedCents).toBe(50_000);
    expect(byId['D']?.points).toBe(120);
    expect(byId['D']?.allocatedCents).toBe(25_000);
  });

  it("leaves the pool undistributed for a zero-point month", () => {
    const statement = buildMonthStatement({
      monthId: "2026-10",
      events: [baseEvent({ id: "empty", endsAt: "2026-10-15T10:00:00.000Z", status: "completed" })],
      memberSignals: [],
      eligibleRevenueCents: 1_000_000,
      status: "provisional",
      updatedAt: "2026-11-01T00:00:00.000Z",
    });
    expect(statement.totalEventPoints).toBe(0);
    expect(statement.allocations).toEqual([]);
    expect(statement.undistributedCents).toBe(250_000);
  });

  it("pays Sara more than Nil by points share, not event count", () => {
    const events: EventEligibility[] = [
      { id: "sara-a", title: "Sara A", endsAt: "2026-11-05T10:00:00.000Z", status: "completed", hostId: "Sara" },
      { id: "sara-b", title: "Sara B", endsAt: "2026-11-08T10:00:00.000Z", status: "completed", hostId: "Sara" },
      { id: "nil-c", title: "Nil C", endsAt: "2026-11-06T10:00:00.000Z", status: "completed", hostId: "Nil" },
      { id: "nil-d", title: "Nil D", endsAt: "2026-11-12T10:00:00.000Z", status: "completed", hostId: "Nil" },
      { id: "nil-e", title: "Nil E", endsAt: "2026-11-18T10:00:00.000Z", status: "completed", hostId: "Nil" },
    ];

    const signals: MemberEventSignals[] = [
      // Sara A: 15 + 5 = 20
      baseSignals({
        eventId: "sara-a",
        memberId: "a1",
        rsvp: true,
        attended: true,
        completed: true,
        rating: 5,
        writtenReview: true,
        shared: true,
      }),
      baseSignals({ eventId: "sara-a", memberId: "a2", rsvp: true, attended: true }),
      // Sara B: 3 × 15 = 45
      ...[0, 1, 2].map((i) =>
        baseSignals({
          eventId: "sara-b",
          memberId: `b${i}`,
          rsvp: true,
          attended: true,
          completed: true,
          rating: 5,
          writtenReview: true,
          shared: true,
        }),
      ),
      // Nil C: two RSVP no-shows = 2
      baseSignals({ eventId: "nil-c", memberId: "c1", rsvp: true }),
      baseSignals({ eventId: "nil-c", memberId: "c2", rsvp: true }),
      // Nil D: walk-in attend + complete + 3★ = 10
      baseSignals({
        eventId: "nil-d",
        memberId: "d1",
        attended: true,
        completed: true,
        rating: 3,
      }),
      // Nil E: RSVP + share = 2
      baseSignals({ eventId: "nil-e", memberId: "e1", rsvp: true, shared: true }),
    ];

    const statement = buildMonthStatement({
      monthId: "2026-11",
      events,
      memberSignals: signals,
      eligibleRevenueCents: 1_000_000,
      status: "finalized",
      updatedAt: "2026-12-08T00:00:00.000Z",
    });

    expect(statement.totalEventPoints).toBe(79);
    expect(statement.facilitatorPoolCents).toBe(250_000);

    const byId = Object.fromEntries(statement.allocations.map((row) => [row.facilitatorId, row]));
    expect(byId["Sara"]?.points).toBe(65);
    expect(byId["Nil"]?.points).toBe(14);
    // Nil hosted more events; Sara still earns more by points share (~$2,057 vs ~$443).
    expect(byId["Sara"]?.allocatedCents).toBe(205_696);
    expect(byId["Nil"]?.allocatedCents).toBe(44_304);
    expect(byId["Sara"]!.allocatedCents).toBeGreaterThan(byId["Nil"]!.allocatedCents);

    expect(eventPoolShareCents(statement.facilitatorPoolCents, 20, statement.totalEventPoints)).toBe(
      Math.floor((250_000 * 20) / 79),
    );
  });
});

describe("pointsActionLabels", () => {
  it("lists member action points", () => {
    const rows = pointsActionLabels();
    expect(rows.map((row) => row.type)).toEqual(["rsvp", "attend", "complete", "rating", "written_review", "share"]);
    expect(rows.find((row) => row.type === "rsvp")?.points).toBe("1");
  });
});

describe("cutover and review window", () => {
  it("treats months on/after cutover as v1", () => {
    expect(isEventPointsCutoverMonth("2026-11")).toBe(false);
    expect(isEventPointsCutoverMonth(EVENT_POINTS_CUTOVER_MONTH)).toBe(true);
    expect(isEventPointsCutoverMonth("2027-01")).toBe(true);
  });

  it("keeps the review window open for 7 Bangkok days after month end", () => {
    const closes = reviewWindowClosesAt("2026-11");
    // Nov 2026 ends 2026-11-30 17:00 UTC (= Dec 1 00:00 Bangkok); +7 days → Dec 8 00:00 Bangkok
    expect(closes.toISOString()).toBe("2026-12-07T17:00:00.000Z");
    expect(isReviewWindowOpen("2026-11", new Date("2026-12-07T16:00:00.000Z"))).toBe(true);
    expect(isReviewWindowOpen("2026-11", new Date("2026-12-07T17:00:00.000Z"))).toBe(false);
  });
});

describe("launch-check scenarios", () => {
  it("scores no-show, walk-in, partial, all star ratings, and share-only without equal-pot pay", () => {
    const event = baseEvent({ status: "published" });
    const onEvent = (overrides: Partial<MemberEventSignals>) => baseSignals({ eventId: event.id, ...overrides });
    const signals: MemberEventSignals[] = [
      onEvent({ memberId: "noshow", rsvp: true }),
      onEvent({
        memberId: "walkin",
        attended: true,
        completed: true,
        rating: 5,
        writtenReview: true,
      }),
      onEvent({ memberId: "partial", rsvp: true, attended: true, completed: false }),
      ...[1, 2, 3, 4, 5].map((stars) =>
        onEvent({
          memberId: `star-${stars}`,
          attended: true,
          rating: stars,
          writtenReview: true,
        }),
      ),
      onEvent({ memberId: "share-only", rsvp: true, shared: true }),
      onEvent({
        memberId: host,
        rsvp: true,
        attended: true,
        completed: true,
        rating: 5,
        writtenReview: true,
        shared: true,
      }),
    ];
    const totals = summarizeEventPoints(event, signals);
    expect(totals.eligible).toBe(true);
    const byId = Object.fromEntries(totals.memberScores.map((row) => [row.memberId, row.totalPoints]));
    expect(byId["noshow"]).toBe(1);
    expect(byId["walkin"]).toBe(4 + 4 + 4 + 1);
    expect(byId["partial"]).toBe(1 + 4);
    expect(byId["star-1"]).toBe(4 + 0 + 1);
    expect(byId["star-5"]).toBe(4 + 4 + 1);
    expect(byId["share-only"]).toBe(2);
    expect(byId[host]).toBe(0);

    const statement = buildMonthStatement({
      monthId: "2026-11",
      events: [event],
      memberSignals: signals,
      eligibleRevenueCents: 1_000_000,
      status: "provisional",
      updatedAt: "2026-11-20T00:00:00.000Z",
    });
    // Points-share: host gets 100% of pool when they are the only facilitator with points.
    expect(statement.allocations).toHaveLength(1);
    expect(statement.allocations[0]?.facilitatorId).toBe(host);
    expect(statement.allocations[0]?.allocatedCents).toBe(250_000);
    expect(statement.undistributedCents).toBe(0);
    // Guard: equal-pot helpers are gone; pay equals full pool for sole facilitator, not pot×score/10.
    expect(statement.facilitatorPoolCents).toBe(facilitatorPoolCents(1_000_000));
  });

  it("recalculates after a review edit without double-awarding", () => {
    const first = collapseMemberSignals([
      baseSignals({ attended: true, rating: 3, writtenReview: false }),
      baseSignals({ attended: true, rating: 5, writtenReview: true }),
    ]);
    expect(first).toHaveLength(1);
    const score = scoreMemberEvent(first[0]!, { creditedFacilitatorIds: [host] });
    expect(score.totalPoints).toBe(4 + 4 + 1);
  });

  it("excludes canceled events from the month pie", () => {
    const statement = buildMonthStatement({
      monthId: "2026-11",
      events: [baseEvent({ status: "cancelled" }), baseEvent({ id: "ok", status: "completed" })],
      memberSignals: [baseSignals({ eventId: "ok", rsvp: true })],
      eligibleRevenueCents: 400_000,
      status: "provisional",
      updatedAt: "2026-11-20T00:00:00.000Z",
    });
    expect(statement.eligibleEventCount).toBe(1);
    expect(statement.totalEventPoints).toBe(1);
  });

  it("records a zero-point month as fully undistributed", () => {
    const statement = buildMonthStatement({
      monthId: "2026-10",
      events: [baseEvent({ id: "empty", endsAt: "2026-10-15T10:00:00.000Z" })],
      memberSignals: [],
      eligibleRevenueCents: 800_000,
      status: "provisional",
      updatedAt: "2026-11-01T00:00:00.000Z",
    });
    expect(statement.allocations).toEqual([]);
    expect(statement.undistributedCents).toBe(200_000);
  });

  it("is idempotent for duplicate share signals", () => {
    const totals = summarizeEventPoints(baseEvent(), [
      baseSignals({ shared: true }),
      baseSignals({ shared: true }),
      baseSignals({ shared: true }),
    ]);
    expect(totals.uniqueSharers).toBe(1);
    expect(totals.pointsByAction.share).toBe(EVENT_POINTS_RULES.share);
  });
});

describe("48-hour event review window", () => {
  const ends = "2026-12-03T10:00:00.000Z";
  it("is open just before 48 hours after the event ends", () => {
    expect(isEventReviewOpen(ends, new Date("2026-12-05T09:59:00.000Z"))).toBe(true);
  });
  it("closes exactly 48 hours after the event ends", () => {
    expect(isEventReviewOpen(ends, new Date("2026-12-05T10:00:00.000Z"))).toBe(false);
  });
  it("is not open before the event ends", () => {
    expect(isEventReviewOpen(ends, new Date("2026-12-03T09:59:00.000Z"))).toBe(false);
  });
});
