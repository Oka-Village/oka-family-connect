import { describe, expect, it } from "vitest";
import {
  crestRank,
  earnedBadgeIds,
  memberHasBadge,
  parseMemberBadgeSignals,
  parseMemberBadgeSignalsMap,
  practiceTier,
  strongestCrest,
} from "./member-badges";

describe("practiceTier", () => {
  it("maps attendance counts to 10 / 30 / 108 steps", () => {
    expect(practiceTier(0)).toBe(0);
    expect(practiceTier(9)).toBe(0);
    expect(practiceTier(10)).toBe(10);
    expect(practiceTier(29)).toBe(10);
    expect(practiceTier(30)).toBe(30);
    expect(practiceTier(107)).toBe(30);
    expect(practiceTier(108)).toBe(108);
  });
});

describe("earnedBadgeIds", () => {
  it("returns trust badges and only public practice pills (30 or 108)", () => {
    expect(
      earnedBadgeIds({
        pod_member: true,
        lifetime_member: true,
        vetted_facilitator: false,
        practice_count: 12,
      }),
    ).toEqual(["pod_member", "lifetime_member"]);

    expect(
      earnedBadgeIds({
        pod_member: false,
        lifetime_member: false,
        vetted_facilitator: true,
        practice_count: 42,
      }),
    ).toEqual(["vetted_facilitator", "practice_30"]);

    expect(
      earnedBadgeIds({
        pod_member: false,
        lifetime_member: false,
        vetted_facilitator: false,
        practice_count: 108,
      }),
    ).toEqual(["practice_108"]);
  });

  it("orders pills Vetted → Pod → Lifetime → practice", () => {
    expect(
      earnedBadgeIds({
        pod_member: true,
        lifetime_member: true,
        vetted_facilitator: true,
        practice_count: 30,
      }),
    ).toEqual(["vetted_facilitator", "pod_member", "lifetime_member", "practice_30"]);
  });
});

describe("strongestCrest", () => {
  it("prefers vetted, then pod, then lifetime, then practice", () => {
    expect(
      strongestCrest({
        pod_member: true,
        lifetime_member: true,
        vetted_facilitator: true,
        practice_count: 108,
      }),
    ).toBe("vetted_facilitator");
    expect(
      strongestCrest({
        pod_member: true,
        lifetime_member: true,
        vetted_facilitator: false,
        practice_count: 108,
      }),
    ).toBe("pod_member");
    expect(
      strongestCrest({
        pod_member: false,
        lifetime_member: true,
        vetted_facilitator: false,
        practice_count: 108,
      }),
    ).toBe("lifetime_member");
    expect(
      strongestCrest({
        pod_member: false,
        lifetime_member: false,
        vetted_facilitator: false,
        practice_count: 30,
      }),
    ).toBe("practice_30");
    expect(
      strongestCrest({
        pod_member: false,
        lifetime_member: false,
        vetted_facilitator: false,
        practice_count: 5,
      }),
    ).toBeNull();
  });
});

describe("parseMemberBadgeSignals", () => {
  it("accepts RPC-shaped objects and rejects partial payloads", () => {
    expect(
      parseMemberBadgeSignals({
        pod_member: true,
        lifetime_member: false,
        vetted_facilitator: false,
        practice_count: 31.9,
      }),
    ).toEqual({
      pod_member: true,
      lifetime_member: false,
      vetted_facilitator: false,
      practice_count: 31,
    });
    expect(parseMemberBadgeSignals(null)).toBeNull();
    expect(parseMemberBadgeSignals({ pod_member: true })).toBeNull();
  });
});

describe("parseMemberBadgeSignalsMap", () => {
  it("parses id-keyed batch payloads and skips invalid rows", () => {
    const a = "11111111-1111-1111-1111-111111111111";
    const b = "22222222-2222-2222-2222-222222222222";
    expect(
      parseMemberBadgeSignalsMap({
        [a]: {
          pod_member: true,
          lifetime_member: false,
          vetted_facilitator: false,
          practice_count: 30,
        },
        [b]: { pod_member: true },
      }),
    ).toEqual({
      [a]: {
        pod_member: true,
        lifetime_member: false,
        vetted_facilitator: false,
        practice_count: 30,
      },
    });
    expect(parseMemberBadgeSignalsMap(null)).toEqual({});
    expect(parseMemberBadgeSignalsMap([])).toEqual({});
  });
});

describe("crestRank", () => {
  it("orders vetted → pod → lifetime → 108 → 30 → none", () => {
    expect(crestRank({ pod_member: false, lifetime_member: false, vetted_facilitator: true, practice_count: 0 })).toBe(0);
    expect(crestRank({ pod_member: true, lifetime_member: false, vetted_facilitator: false, practice_count: 0 })).toBe(1);
    expect(crestRank({ pod_member: false, lifetime_member: true, vetted_facilitator: false, practice_count: 0 })).toBe(2);
    expect(crestRank({ pod_member: false, lifetime_member: false, vetted_facilitator: false, practice_count: 108 })).toBe(3);
    expect(crestRank({ pod_member: false, lifetime_member: false, vetted_facilitator: false, practice_count: 30 })).toBe(4);
    expect(crestRank({ pod_member: false, lifetime_member: false, vetted_facilitator: false, practice_count: 0 })).toBe(5);
    expect(crestRank(null)).toBe(5);
  });
});

describe("memberHasBadge", () => {
  it("matches earned public badges only", () => {
    const signals = {
      pod_member: true,
      lifetime_member: false,
      vetted_facilitator: false,
      practice_count: 108,
    };
    expect(memberHasBadge(signals, "pod_member")).toBe(true);
    expect(memberHasBadge(signals, "practice_108")).toBe(true);
    expect(memberHasBadge(signals, "practice_30")).toBe(false);
    expect(memberHasBadge(signals, "lifetime_member")).toBe(false);
    expect(memberHasBadge(null, "pod_member")).toBe(false);
  });
});
