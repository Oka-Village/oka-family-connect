import { z } from "zod";

/** Blank contact information is valid and stored as null. */
export const profileContactSchema = z.string().trim().max(200, "Contact must be 200 characters or fewer.").transform((value) => value || null);

/** Onboarding requires a non-empty phone / WhatsApp contact. */
export const requiredProfileContactSchema = z
  .string()
  .trim()
  .min(1, "Please add your phone number.")
  .max(200, "Contact must be 200 characters or fewer.");
