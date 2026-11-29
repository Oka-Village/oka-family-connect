import { firstNameFromDisplayName } from "@/lib/event-notifications";

export const WELCOME_EMAIL_FROM = "Liran | One World Family <liran@oneworldfamily.app>";
export const WELCOME_EMAIL_REPLY_TO = "liran@okavillage.com";
export const WELCOME_EMAIL_TEST_RECIPIENT = "liran@okavillage.com";
export const WELCOME_EMAIL_DELIVERY_TYPE = "welcome_email_delivery";
export const WELCOME_WEBINAR_URL = "https://luma.com/okaoneworldfamily";
export const WELCOME_EVENTS_URL = "https://www.oneworldfamily.app/events";
export const WELCOME_PODS_URL = "https://www.oneworldfamily.app/pods";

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

Thank you for joining the One World Family. I'm genuinely happy to welcome you into our community!

We've created this space to bring people closer together, share wisdom, grow, and discover what's possible when we support one another.

Here are a few ways to get started:

♡ Let's meet personally

We'd love to offer you a personalized one-on-one onboarding call to help you discover how to make the most of our community, events, and all the possibilities available to you.

Simply reply to this email saying, "I'd like to schedule a one-on-one," and we'll send you a scheduling link.

♡ Join an introductory webinar

Three times a week, we host introductory webinars for new members. It's a wonderful opportunity to understand how everything works, meet other members, and ask questions in a friendly group setting.

Join an upcoming webinar: ${WELCOME_WEBINAR_URL}

♡ Explore our upcoming gatherings

From live meditations and meaningful conversations to workshops, personal development, and shared learning, there's always something to discover.

Explore our upcoming events: ${WELCOME_EVENTS_URL}

♡ We're here for you

We'd love to hear your feedback, suggestions, ideas, and even your challenges. Please never hesitate to reply directly to this email. We're building this community together, and your voice matters.

Looking forward to getting to know you!

With love and gratitude,

Liran Jakob Rosenfeld
Founder, One World Family
╰(´︶\`)╯♡

P.S. The One World Family is built on a philosophy of trust, generosity, reciprocity, and mutual benefit. At the heart of this philosophy is a transformative workshop called Pods: The Art of Being Together.

One of the most meaningful ways to truly experience what the One World Family is about is to participate in a Pod workshop.

You can register through the platform or discover more about the Pods here: ${WELCOME_PODS_URL}`;

  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#F9F8F4;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F9F8F4;"><tr><td style="padding:32px 16px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#F9F8F4;border:1px solid #E4DACD;border-radius:24px;"><tr><td style="padding:38px 30px;"><p style="margin:0 0 22px;font-family:Inter,Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#BB6A4D;">One World Family</p><h1 style="margin:0 0 24px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.25;font-weight:normal;color:#372C24;">Welcome to the One World Family, ${safeName} ♡</h1>${paragraph(`Hi ${firstName},`)}${paragraph("Thank you for joining the One World Family. I'm genuinely happy to welcome you into our community!")}${paragraph("We've created this space to bring people closer together, share wisdom, grow, and discover what's possible when we support one another.")}${paragraph("Here are a few ways to get started:")}${section("Let's meet personally", "We'd love to offer you a personalized one-on-one onboarding call to help you discover how to make the most of our community, events, and all the possibilities available to you.")}${paragraph('Simply reply to this email saying, "I\'d like to schedule a one-on-one," and we\'ll send you a scheduling link.')}${section("Join an introductory webinar", "Three times a week, we host introductory webinars for new members. It's a wonderful opportunity to understand how everything works, meet other members, and ask questions in a friendly group setting.")}<p style="margin:0 0 18px;font-family:Inter,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.75;">${inlineLink("Join an upcoming webinar", WELCOME_WEBINAR_URL)}</p>${section("Explore our upcoming gatherings", "From live meditations and meaningful conversations to workshops, personal development, and shared learning, there's always something to discover.")}<p style="margin:0 0 18px;font-family:Inter,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.75;">${inlineLink("Explore our upcoming events", WELCOME_EVENTS_URL)}</p>${section("We're here for you", "We'd love to hear your feedback, suggestions, ideas, and even your challenges. Please never hesitate to reply directly to this email. We're building this community together, and your voice matters.")}${paragraph("Looking forward to getting to know you!")}<p style="margin:26px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:18px;line-height:1.6;color:#372C24;">With love and gratitude,<br><br>Liran Jakob Rosenfeld<br>Founder, One World Family<br><span style="color:#BB6A4D;">╰(´︶\`)╯♡</span></p><div style="margin-top:30px;padding-top:24px;border-top:1px solid #E4DACD;">${paragraph("P.S. The One World Family is built on a philosophy of trust, generosity, reciprocity, and mutual benefit. At the heart of this philosophy is a transformative workshop called Pods: The Art of Being Together.")}${paragraph("One of the most meaningful ways to truly experience what the One World Family is about is to participate in a Pod workshop.")}<p style="margin:0;font-family:Inter,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.75;color:#372C24;">You can register through the platform or ${inlineLink("discover more about the Pods here", WELCOME_PODS_URL)}.</p></div></td></tr></table></td></tr></table></body></html>`;

  return { firstName, subject, text, html };
}
