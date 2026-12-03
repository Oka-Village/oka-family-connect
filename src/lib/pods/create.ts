import { z } from "zod";
import { POD_ENCOUNTER_COUNT } from "./constants";

export const podCreateSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(4000).optional().nullable(),
  photoUrl: z.string().trim().min(1, "A cover photo is required").max(500),
  timezone: z.string().trim().min(1).max(80),
  meetUrl: z.string().url().optional().nullable().or(z.literal("")),
  encounters: z.array(z.object({
    topic: z.string().trim().min(1).max(80),
    startsAt: z.string().datetime({ offset: true }),
    endsAt: z.string().datetime({ offset: true }).nullable().optional(),
  })).length(POD_ENCOUNTER_COUNT),
});