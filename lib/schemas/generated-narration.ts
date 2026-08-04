import { z } from "zod";

export const kokoroVoiceSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  language: z.string().min(1),
  accent: z.string().min(1),
  genderPresentation: z.string().min(1),
  description: z.string().min(1),
});

export const kokoroVoicesResponseSchema = z.object({ voices: z.array(kokoroVoiceSchema).length(7) });
export const kokoroHealthSchema = z.object({ status: z.literal("ok"), provider: z.literal("kokoro"), sampleRate: z.literal(24000) });

export const voiceGenerationUpstreamSchema = z.object({
  filename: z.string().regex(/^narration-[a-f0-9]{12}\.wav$/),
  audioPath: z.string().regex(/^\/audio\/[A-Za-z0-9_-]+\/narration-[a-f0-9]{12}\.wav$/),
  durationSeconds: z.number().positive(),
  sampleRate: z.literal(24000),
  voice: z.string().min(1),
  speed: z.number().min(0.75).max(1.5),
  projectId: z.string().regex(/^[A-Za-z0-9_-]+$/),
  generatedAt: z.string().datetime(),
});

export const generatedNarrationSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().regex(/^[A-Za-z0-9_-]+$/),
  filename: z.string().regex(/^narration-[a-f0-9]{12}\.wav$/),
  audioUrl: z.string().regex(/^\/api\/voice\/audio\/[A-Za-z0-9_-]+\/narration-[a-f0-9]{12}\.wav$/),
  voiceId: z.string().min(1),
  voiceName: z.string().min(1),
  speed: z.number().min(0.75).max(1.5),
  durationSeconds: z.number().positive(),
  sampleRate: z.literal(24000),
  scriptId: z.string().min(1),
  scriptWordCount: z.number().int().positive(),
  scriptSnapshot: z.string().min(1).max(5000),
  generatedAt: z.string().datetime(),
  provider: z.literal("kokoro"),
});

export const voiceSettingsSchema = z.object({
  voiceId: z.string().min(1).default("af_heart"),
  speed: z.number().min(0.75).max(1.5).default(1),
});

export type KokoroVoice = z.infer<typeof kokoroVoiceSchema>;
export type GeneratedNarration = z.infer<typeof generatedNarrationSchema>;
export type VoiceSettings = z.infer<typeof voiceSettingsSchema>;
