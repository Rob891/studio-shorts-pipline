import { z } from "zod";

import { famousPeopleSchema } from "@/lib/schemas/famous-person";

export const peopleDiscoveryResponseSchema = z.object({
  people: famousPeopleSchema,
  source: z.enum(["mock", "gemini"]),
  generatedAt: z.string().datetime(),
});

export type PeopleDiscoveryResponse = z.infer<typeof peopleDiscoveryResponseSchema>;
