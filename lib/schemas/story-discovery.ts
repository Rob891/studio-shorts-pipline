import { z } from "zod";

import { storyIdeasSchema } from "@/lib/schemas/story-idea";

export const storyDiscoveryResponseSchema = z.object({
  stories: storyIdeasSchema,
  source: z.enum(["mock", "gemini"]),
  generatedAt: z.string().datetime(),
});

export type StoryDiscoveryResponse = z.infer<typeof storyDiscoveryResponseSchema>;
