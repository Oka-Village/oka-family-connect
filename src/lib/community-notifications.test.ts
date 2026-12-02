import { describe, expect, it } from "vitest";
import {
  formatUsd,
  paymentAdminNotice,
  paymentMemberNotice,
  paymentSlackText,
  paymentTypeLabel,
  planLabel,
} from "./community-notifications";

const baseFacts = {
  memberName: "Ana",
  memberEmail: "a@x.com",
  purpose: "membership_monthly" as const,
  paymentType: "Subscription Payment",
  amountCents: 2900,
  currency: "usd",
  reference: "cs_1",
  referrer: "Liran",
  status: "paid",
  paidAt: "2026-03-01T12:00:00.000Z",
};

describe("payment alerts", () => {
  it("labels founding payments as Founding membership", () => {
    expect(planLabel("founding_lifetime")).toBe("Founding membership");
  });

  it("buckets purposes into Pod vs Subscription", () => {
    expect(paymentTypeLabel("pod")).toBe("Pod Payment");
    expect(paymentTypeLabel("membership_monthly")).toBe("Subscription Payment");
    expect(paymentTypeLabel("founding_lifetime")).toBe("Subscription Payment");
  });

  it("formats $250 founding amount with currency", () => {
    expect(formatUsd(25000)).toBe("$250.00 USD");
  });

  it("includes member, type, amount, status, date, reference and referrer in Slack", () => {
    const text = paymentSlackText(baseFacts);
    expect(text).toContain("Subscription Payment");
    expect(text).toContain("$29.00 USD");
    expect(text).toContain("Status: paid");
    expect(text).toContain("cs_1");
    expect(text).toContain("Referred by: Liran");
  });

  it("includes pod name for Pod Payment Slack and admin notices", () => {
    const facts = {
      ...baseFacts,
      purpose: "pod" as const,
      paymentType: "Pod Payment",
      amountCents: 17500,
      podName: "Sunrise Circle",
    };
    expect(paymentSlackText(facts)).toContain("Pod: Sunrise Circle");
    const notice = paymentAdminNotice(facts, "https://example.com/admin?tab=paid-members");
    expect(notice.subject).toContain("Pod Payment");
    expect(notice.paragraphs.some((p) => p.includes("Sunrise Circle"))).toBe(true);
  });

  it("uses pod seat copy for member Pod payment emails", () => {
    const notice = paymentMemberNotice({
      firstName: "Ana",
      purpose: "pod",
      amountCents: 17500,
      currency: "usd",
      profileUrl: "https://example.com/profile",
      podName: "Sunrise Circle",
      podsUrl: "https://example.com/pods/1",
    });
    expect(notice.subject).toContain("Pod payment");
    expect(notice.paragraphs.join(" ")).toContain("Sunrise Circle");
    expect(notice.paragraphs.join(" ")).not.toContain("membership is active");
  });
});
