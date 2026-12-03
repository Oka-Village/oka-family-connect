import { firstNameFromDisplayName } from "@/lib/event-notifications";

export const WELCOME_EMAIL_FROM = "Liran | One World Family <liran@oneworldfamily.app>";
export const WELCOME_EMAIL_REPLY_TO = "guy@okavillage.com";
export const WELCOME_EMAIL_TEST_RECIPIENT = "liran@okavillage.com";
export const WELCOME_EMAIL_DELIVERY_TYPE = "welcome_email_delivery";
export const WELCOME_WEBINAR_URL = "https://luma.com/okaoneworldfamily";
export const WELCOME_EVENTS_URL = "https://www.oneworldfamily.app/events";
export const WELCOME_GUY_EMAIL = "guy@okavillage.com";
/** Optional one-on-one welcome talk booking (Guy). Shared by Home and Profile CTAs. */
export const WELCOME_TALK_URL = "https://cal.com/guy-oka/welcome-talk";

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function welcomeFirstName(displayName: string | null | undefined) {
  return displayName === "A new member" ? "there" : firstNameFromDisplayName(displayName);
}

/** Approved welcome emails send by default; an explicit false remains an emergency pause. */
export function welcomeEmailAutomationEnabled(value: string | undefined) {
  return value !== "false";
}

/** The member UUID is also the notification-row UUID, making the claim atomic without a migration. */
export function welcomeEmailDeliveryMarker(userId: string, claimedAt: string) {
  return {
    id: userId,
    user_id: userId,
    type: WELCOME_EMAIL_DELIVERY_TYPE,
    title: "Welcome email delivery",
    body: null,
    link: null,
    read_at: claimedAt,
  };
}

export function welcomeEmailIdempotencyKey(userId: string) {
  return `welcome-member/${userId}`;
}

function paragraph(text: string) {
  return `<p style="margin:0 0 18px;font-family:Inter,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.75;color:#372C24;">${escapeHtml(text)}</p>`;
}

function section(title: string, body: string) {
  return `<div style="margin:26px 0 0;"><p style="margin:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-size:21px;line-height:1.4;color:#BB6A4D;">♡ ${escapeHtml(title)}</p>${paragraph(body)}</div>`;
}

function inlineLink(label: string, href: string) {
  return `<a href="${escapeHtml(href)}" style="color:#BB6A4D;font-weight:600;text-decoration:underline;">${escapeHtml(label)}</a>`;
}

export function buildWelcomeEmail(displayName: string | null | undefined) {
  const firstName = welcomeFirstName(displayName);
  const safeName = escapeHtml(firstName);
  const subject = `Welcome to the One World Family, ${firstName} ♡`;
  const text = `Hi ${firstName},

I'm Liran, co-founder of Oka, One World Family.

I just wanted to personally welcome you and thank you for signing up. I'm happy you found your way to us.

Here are a couple of ways to get started:

♡ Join an introductory webinar

Join one of our introductory webinars to get to know us and hear about what we're building.

Join an upcoming webinar: ${WELCOME_WEBINAR_URL}

♡ Explore our upcoming events

Explore our upcoming events, including community gatherings, workshops and meditations.

Explore our upcoming events: ${WELCOME_EVENTS_URL}

I'd also love to hear a little about you, what brought you here and what you're hoping to find in our community. Feel free to reply and share.

Would you like a one-on-one welcome session to help you get started? Just write to ${WELCOME_GUY_EMAIL}. He'll give you a warm tour, answer your questions and help you make the most of what the family has to offer.

I hope to meet you at one of our gatherings soon.

With appreciation,

Liran
╰(´︶\`)╯♡`;

  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#F9F8F4;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F9F8F4;"><tr><td style="padding:32px 16px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#F9F8F4;border:1px solid #E4DACD;border-radius:24px;"><tr><td style="padding:38px 30px;"><p style="margin:0 0 22px;font-family:Inter,Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#BB6A4D;">One World Family</p><h1 style="margin:0 0 24px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.25;font-weight:normal;color:#372C24;">Welcome to the One World Family, ${safeName} ♡</h1>${paragraph(`Hi ${firstName},`)}${paragraph("I'm Liran, co-founder of Oka, One World Family.")}${paragraph("I just wanted to personally welcome you and thank you for signing up. I'm happy you found your way to us.")}${paragraph("Here are a couple of ways to get started:")}${section("Join an introductory webinar", "Join one of our introductory webinars to get to know us and hear about what we're building.")}<p style="margin:0 0 18px;font-family:Inter,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.75;">${inlineLink("Join an upcoming webinar", WELCOME_WEBINAR_URL)}</p>${section("Explore our upcoming events", "Explore our upcoming events, including community gatherings, workshops and meditations.")}<p style="margin:0 0 18px;font-family:Inter,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.75;">${inlineLink("Explore our upcoming events", WELCOME_EVENTS_URL)}</p>${paragraph("I'd also love to hear a little about you, what brought you here and what you're hoping to find in our community. Feel free to reply and share.")}${paragraph(`Would you like a one-on-one welcome session to help you get started? Just write to ${WELCOME_GUY_EMAIL}. He'll give you a warm tour, answer your questions and help you make the most of what the family has to offer.`)}${paragraph("I hope to meet you at one of our gatherings soon.")}<p style="margin:26px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:18px;line-height:1.6;color:#372C24;">With appreciation,<br><br>Liran<br><span style="color:#BB6A4D;">╰(´︶\`)╯♡</span></p></td></tr></table></td></tr></table></body></html>`;

  return { firstName, subject, text, html };
}
