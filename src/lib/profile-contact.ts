import { z } from "zod";
import { normalizePhone } from "./host-contact";

/** Keep phone formatting characters while removing letters from typing and paste. */
export function sanitizePhoneInput(value: string): string {
  return value.replace(/[^0-9+()\-.\s]/g, "");
}

/** Blank contact information is valid and stored as null. */
export const profileContactSchema = z.string().trim().max(200, "Contact must be 200 characters or fewer.").transform((value) => value || null);

/** Onboarding requires a non-empty phone / WhatsApp contact. */
export const requiredProfileContactSchema = z
  .string()
  .trim()
  .min(1, "Please add your phone number.")
  .max(200, "Contact must be 200 characters or fewer.")
  .refine((value) => normalizePhone(value) !== null, "Please enter a valid phone number with country code, e.g. +880 1700000000.");
