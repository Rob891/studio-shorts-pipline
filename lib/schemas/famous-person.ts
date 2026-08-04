import { z } from "zod";

export const famousPersonCategories = [
  "Athlete",
  "Musician",
  "Actor",
  "Creator",
  "Business",
  "Politics",
  "Internet Personality",
  "Historical Figure",
  "Other",
] as const;

export const famousPersonSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.enum(famousPersonCategories),
  knownFor: z.string().min(1),
  trendingReason: z.string().min(1),
  suggestedStoryAngle: z.string().min(1),
  searchKeywords: z.array(z.string().min(1)).min(1),
  imageUrl: z.string().url().optional(),
});

export const famousPeopleSchema = z.array(famousPersonSchema).length(5);

export type FamousPerson = z.infer<typeof famousPersonSchema>;
