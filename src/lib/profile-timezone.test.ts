import { describe, expect, it, vi, beforeEach } from "vitest";

const updateEq = vi.fn(async () => ({ error: null }));
const update = vi.fn(() => ({ eq: updateEq }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({ update })),
  },
}));

import { deviceTimezone, syncProfileTimezone } from "./profile-timezone";

describe("deviceTimezone", () => {
  it("returns a validated IANA zone from the runtime", () => {
    const zone = deviceTimezone();
    expect(zone).toBeTruthy();
    expect(typeof zone).toBe("string");
  });
});

describe("syncProfileTimezone", () => {
  beforeEach(() => {
    update.mockClear();
    updateEq.mockClear();
  });

  it("skips the write when the stored zone already matches the device", async () => {
    const zone = deviceTimezone();
    expect(zone).toBeTruthy();
    const result = await syncProfileTimezone({ userId: "member", stored: zone });
    expect(result).toBe(zone);
    expect(update).not.toHaveBeenCalled();
  });

  it("writes the device zone when the stored value differs", async () => {
    const zone = deviceTimezone();
    expect(zone).toBeTruthy();
    const result = await syncProfileTimezone({ userId: "member", stored: null });
    expect(result).toBe(zone);
    expect(update).toHaveBeenCalledWith({ timezone: zone });
    expect(updateEq).toHaveBeenCalledWith("id", "member");
  });
});
