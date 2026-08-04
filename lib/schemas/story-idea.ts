import { z } from "zod";

export const storyTones = ["Inspirational", "Dramatic", "Surprising", "Educational", "Emotional", "Controversial"] as const;

export const storyIdeaSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(5).max(100),
  hook: z.string().min(10).max(180),
  summary: z.string().min(20).max(500),
  whyItWorks: z.string().min(15).max(300),
  keyBeats: z.array(z.string().min(5).max(160)).min(3).max(5),
  tone: z.enum(storyTones),
  estimatedDurationSeconds: z.number().int().min(45).max(60),
  searchKeywords: z.array(z.string().min(1)).min(2).max(6),
});

export const storyIdeasSchema = z.array(storyIdeaSchema).length(5);
export type StoryIdea = z.infer<typeof storyIdeaSchema>;
