import type { GeneratedNarration, KokoroVoice } from "@/lib/schemas/generated-narration";

export type GenerateNarrationInput = {
  text: string;
  voiceId: string;
  speed: number;
  projectId: string;
  scriptId: string;
  scriptWordCount: number;
};

export interface VoiceProvider {
  health(): Promise<{ status: "ok"; provider: "kokoro"; sampleRate: 24000 }>;
  voices(): Promise<KokoroVoice[]>;
  generate(input: GenerateNarrationInput): Promise<GeneratedNarration>;
  audio(projectId: string, filename: string, range?: string): Promise<Response>;
  delete(projectId: string, filename: string): Promise<{ deleted: boolean; missing: boolean }>;
}
