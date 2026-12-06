import { describe, expect, it } from "vitest";

import {
  WELCOME_EMAIL_FROM,
  WELCOME_EMAIL_REPLY_TO,
  WELCOME_EVENTS_URL,
  WELCOME_GUY_EMAIL,
  WELCOME_TALK_URL,
  buildWelcomeEmail,
  welcomeEmailAutomationEnabled,
  welcomeEmailDeliveryMarker,
  welcomeEmailIdempotencyKey,
} from "./welcome-email";

const memberId = "52b9ec09-6a9e-4172-a1c1-c66135373a0d";

describe("welcome email", () => {
  it("personalizes the subject and greeting with the member's first name", () => {
    const message = buildWelcomeEmail("Liran Jakob Rosenfeld");
    expect(message.subject).toBe("Welcome to the One World Family, Liran");
    expect(message.subject).not.toContain("♡");
    expect(message.text).toContain("Hi Liran,");
    expect(message.html).toContain("Hi Liran,");
  });

  it("uses Liran's verified-domain sender and Guy's reply-to address", () => {
    expect(WELCOME_EMAIL_FROM).toBe("Liran | One World Family <liran@oneworldfamily.app>");
    expect(WELCOME_EMAIL_REPLY_TO).toBe("guy@okavillage.com");
    expect(WELCOME_GUY_EMAIL).toBe("guy@okavillage.com");
  });

  it("keeps the events and Guy Cal links clickable in HTML and present in plain text without a webinar CTA", () => {
    const message = buildWelcomeEmail("Fabia");
    expect(message.html).toContain(`href="${WELCOME_EVENTS_URL}"`);
    expect(message.text).toContain(WELCOME_EVENTS_URL);
    expect(message.html).toContain(`href="${WELCOME_TALK_URL}"`);
    expect(message.text).toContain(WELCOME_TALK_URL);
    expect(message.text).not.toContain("luma.com");
    expect(message.html).not.toContain("luma.com");
    expect(message.text).not.toContain("/pods");
    expect(message.html).not.toContain("/pods");
  });

  it("uses Liran's personal welcome letter with Guy's Cal booking link", () => {
    const message = buildWelcomeEmail("Fabia");
    expect(message.text).toContain("Welcome home!");
    expect(message.text).toContain("I'm Liran, co-founder of Oka, One World Family.");
    expect(message.text).toContain("Book a time:");
    expect(message.text).toContain(WELCOME_TALK_URL);
    expect(message.text).not.toContain("Just write to guy@okavillage.com.");
    expect(message.text).toContain("Co-Founder | Oka – One World Family");
    expect(message.text).toContain("PS: Feel free to reply to this email with any questions you may have.");
    expect(message.text).toContain("With appreciation,");
    expect(message.html).toContain("Welcome home!");
    expect(message.html).toContain("I'm Liran, co-founder of Oka, One World Family.");
    expect(message.html).toContain("Book a time:");
    expect(message.html).toContain(WELCOME_TALK_URL);
    expect(message.html).toContain("Co-Founder | Oka – One World Family");
    expect(message.html).toContain("PS: Feel free to reply to this email with any questions you may have.");
    expect(message.html).toContain("With appreciation,");
    expect(message.html).not.toContain("border:1px solid");
    expect(message.html).not.toContain("text-transform:uppercase");
  });

  it("escapes a supplied name without changing the email template", () => {
    const message = buildWelcomeEmail("<Fabia> & friends");
    expect(message.html).toContain("Hi &lt;Fabia&gt;,");
    expect(message.html).not.toContain("Hi <Fabia>,");
  });

  it("automatically sends approved welcome emails without a separate activation setting", () => {
    expect(welcomeEmailAutomationEnabled(undefined)).toBe(true);
    expect(welcomeEmailAutomationEnabled("false")).toBe(false);
    expect(welcomeEmailAutomationEnabled("true")).toBe(true);
  });

  it("uses one atomic database marker and one stable provider key per member", () => {
    const marker = welcomeEmailDeliveryMarker(memberId, "2026-11-29T07:00:00.000Z");
    expect(marker.id).toBe(memberId);
    expect(marker.user_id).toBe(memberId);
    expect(marker.type).toBe("welcome_email_delivery");
    expect(marker.read_at).toBe("2026-11-29T07:00:00.000Z");
    expect(welcomeEmailIdempotencyKey(memberId)).toBe(`welcome-member/${memberId}`);
    expect(welcomeEmailIdempotencyKey(memberId)).toBe(welcomeEmailIdempotencyKey(memberId));
  });
});
