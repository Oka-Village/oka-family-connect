/** Normalizes an international phone number to digits with country code, or null when invalid. */
export function normalizePhone(input: string): string | null {
  const raw = input.trim();
  if (!raw || /[^0-9+()\-.\s]/.test(raw)) return null;
  let digits: string;
  if (raw.startsWith("+")) digits = raw.slice(1).replace(/\D/g, "");
  else if (raw.startsWith("00")) digits = raw.replace(/\D/g, "").slice(2);
  else return null;
  if (raw.slice(1).includes("+")) return null;
  return /^[1-9][0-9]{7,14}$/.test(digits) ? digits : null;
}

export function contactMessage(firstName: string, title: string, kind: "home" | "skill"): string {
  return `Hi ${firstName}, I found your ${kind === "home" ? "home" : "skill"} "${title}" on Oka and would like to connect.`;
}

export function whatsappLink(digits: string, text: string): string {
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function smsLink(digits: string, text: string): string {
  return `sms:+${digits}?&body=${encodeURIComponent(text)}`;
}
