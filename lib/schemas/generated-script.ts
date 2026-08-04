import { z } from "zod";

export const scriptSections = ["hook", "context", "escalation", "twist", "payoff", "ending", "conflict", "turning-point"] as const;
export const scriptInstructions = ["generate", "regenerate", "rewrite-hook", "shorten", "make-more-dramatic", "make-more-factual", "improve-ending"] as const;
export const scriptTones = ["engaging", "dramatic", "factual", "inspirational", "conversational"] as const;

export const scriptSceneSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().min(1).max(8),
  section: z.enum(scriptSections),
  narration: z.string().trim().min(1).max(900),
  estimatedDurationSeconds: z.number().min(1).max(30),
  visualKeywords: z.array(z.string().trim().min(1)).min(1).max(8),
  onScreenText: z.string().trim().min(1).max(100).optional(),
});

export const generatedScriptContentSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(3).max(120),
  fullNarration: z.string().trim().min(1),
  wordCount: z.number().int().min(1),
  estimatedDurationSeconds: z.number().min(1).max(600),
  scenes: z.array(scriptSceneSchema).min(5).max(8),
  endingQuestion: z.string().trim().min(5).max(180),
});

export const generatedScriptSchema = generatedScriptContentSchema.extend({
  source: z.enum(["gemini", "mock"]),
  generatedAt: z.string().datetime(),
}).superRefine((script, context) => {
  const ids = script.scenes.map((scene) => scene.id);
  if (new Set(ids).size !== ids.length) context.addIssue({ code: "custom", message: "Scene IDs must be unique.", path: ["scenes"] });
  script.scenes.forEach((scene, index) => {
    if (scene.order !== index + 1) context.addIssue({ code: "custom", message: "Scenes must use consecutive ordering.", path: ["scenes", index, "order"] });
  });
  if (countWords(script.fullNarration) !== script.wordCount) context.addIssue({ code: "custom", message: "Word count does not match the narration.", path: ["wordCount"] });
});

export type ScriptScene = z.infer<typeof scriptSceneSchema>;
export type GeneratedScript = z.infer<typeof generatedScriptSchema>;
export type ScriptInstruction = (typeof scriptInstructions)[number];
export type ScriptTone = (typeof scriptTones)[number];

export function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function estimateNarrationDuration(wordCount: number): number {
  return Math.round((wordCount / 150) * 60);
}
