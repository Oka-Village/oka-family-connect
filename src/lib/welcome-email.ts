import { firstNameFromDisplayName } from "@/lib/event-notifications";

export const WELCOME_EMAIL_FROM = "Liran | One World Family <liran@oneworldfamily.app>";
export const WELCOME_EMAIL_REPLY_TO = "guy@okavillage.com";
export const WELCOME_EMAIL_TEST_RECIPIENT = "liran@okavillage.com";
export const WELCOME_EMAIL_DELIVERY_TYPE = "welcome_email_delivery";
export const WELCOME_EVENTS_URL = "https://www.oneworldfamily.app/events";
export const WELCOME_GUY_EMAIL = "guy@okavillage.com";
/** Optional one-on-one welcome talk booking (Guy). Shared by Home and Profile CTAs. */
export const WELCOME_TALK_URL = "https://cal.com/guy-oka/welcome-talk";
/** Community announcements WhatsApp group (events + live-session reminders). */
export const ANNOUNCEMENT_WHATSAPP_URL =
  "https://chat.whatsapp.com/K5sToBnNEUNIpKNvClNrJB?s=cl&p=i&mlu=0&ilr=4";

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
  return `<p style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.6;color:#222222;">${escapeHtml(text)}</p>`;
}

export function buildWelcomeEmail(displayName: string | null | undefined) {
  const firstName = welcomeFirstName(displayName);
  const subject = `Welcome to the One World Family, ${firstName}`;
  const text = `Hi ${firstName},

Welcome home!

I'm Liran, co-founder of Oka, One World Family.
I just wanted to personally welcome you and thank you for signing up. I'm happy you found your way to us.

Here are a couple of ways to get started:

1. Explore our upcoming events
${WELCOME_EVENTS_URL}

2. Get a warm tour with Guy — he'll show you how it works and how to get creative with the family.
Book a time: ${WELCOME_TALK_URL}

I hope to meet you at one of our gatherings soon.

With appreciation,

Liran
Co-Founder | Oka – One World Family
╰(´︶\`)╯♡

PS: Feel free to reply to this email with any questions you may have.`;

  const eventsLink = `<a href="${escapeHtml(WELCOME_EVENTS_URL)}" style="color:#222222;text-decoration:underline;">${escapeHtml(WELCOME_EVENTS_URL)}</a>`;
  const talkLink = `<a href="${escapeHtml(WELCOME_TALK_URL)}" style="color:#222222;text-decoration:underline;">${escapeHtml(WELCOME_TALK_URL)}</a>`;
  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:0;">${paragraph(`Hi ${firstName},`)}${paragraph("Welcome home!")}${paragraph("I'm Liran, co-founder of Oka, One World Family.")}${paragraph("I just wanted to personally welcome you and thank you for signing up. I'm happy you found your way to us.")}${paragraph("Here are a couple of ways to get started:")}<p style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.6;color:#222222;">1. Explore our upcoming events<br>${eventsLink}</p><p style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.6;color:#222222;">2. Get a warm tour with Guy — he'll show you how it works and how to get creative with the family.<br>Book a time: ${talkLink}</p>${paragraph("I hope to meet you at one of our gatherings soon.")}<p style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.6;color:#222222;">With appreciation,<br><br>Liran<br>Co-Founder | Oka – One World Family<br>╰(´︶\`)╯♡</p>${paragraph("PS: Feel free to reply to this email with any questions you may have.")}</body></html>`;

  return { firstName, subject, text, html };
}
