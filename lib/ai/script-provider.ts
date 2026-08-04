import type { FamousPerson } from "@/lib/schemas/famous-person";
import type { GeneratedScript, ScriptInstruction, ScriptTone } from "@/lib/schemas/generated-script";
import type { StoryIdea } from "@/lib/schemas/story-idea";

export type GenerateScriptInput = {
  person: FamousPerson;
  story: StoryIdea;
  targetDurationSeconds: number;
  tone: ScriptTone;
  instruction: ScriptInstruction;
  currentScript?: string;
};

export interface ScriptProvider {
  generateScript(input: GenerateScriptInput): Promise<GeneratedScript>;
}

export class ScriptProviderError extends Error {
  constructor(message: string, public readonly code: "CONFIGURATION" | "TIMEOUT" | "RATE_LIMITED" | "INVALID_RESPONSE" | "UNAVAILABLE") {
    super(message);
    this.name = "ScriptProviderError";
  }
}
