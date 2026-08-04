import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";

import { ScriptProviderError } from "@/lib/ai/script-provider";
import type { GenerateScriptInput, ScriptProvider } from "@/lib/ai/script-provider";
import { countWords, generatedScriptContentSchema, generatedScriptSchema } from "@/lib/schemas/generated-script";

const outputJsonSchema = z.toJSONSchema(generatedScriptContentSchema, { target: "draft-7" }) as Record<string, unknown>;
delete outputJsonSchema.$schema;

function statusOf(error: unknown) {
  if (!error || typeof error !== "object") return undefined;
  if ("status" in error && typeof error.status === "number") return error.status;
  if ("code" in error && typeof error.code === "number") return error.code;
  return undefined;
}

function scriptTimeoutMs() {
  const configured = Number(process.env.GEMINI_SCRIPT_TIMEOUT_MS ?? 60_000);
  return Number.isFinite(configured) ? Math.min(120_000, Math.max(30_000, Math.round(configured))) : 60_000;
}

export class GeminiScriptProvider implements ScriptProvider {
  private readonly client: GoogleGenAI;
  constructor(apiKey: string, private readonly model = "gemini-3.1-flash-lite") {
    if (!apiKey.trim()) throw new ScriptProviderError("Gemini is not configured.", "CONFIGURATION");
    this.client = new GoogleGenAI({ apiKey });
  }

  async generateScript(input: GenerateScriptInput) {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const controller = new AbortController();
      const requestTimeoutMs = scriptTimeoutMs();
      const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
      try {
        const response = await this.client.models.generateContent({
          model: this.model,
          contents: [
            "Write one retention-optimized narration script for YouTube Shorts, TikTok, and Instagram Reels.",
            `Selected person: ${JSON.stringify(input.person)}`,
            `Selected story: ${JSON.stringify(input.story)}`,
            `Target duration: ${input.targetDurationSeconds} seconds. Tone: ${input.tone}. Instruction: ${input.instruction}.`,
            input.currentScript ? `Current narration to improve: ${JSON.stringify(input.currentScript)}` : "",
            "Maximize curiosity and viewer retention. The first sentence must create an open loop within three seconds. Resolve that curiosity only near the payoff. Use short, conversational sentences, fast pacing, rising tension, confident energy, and no filler or repetitive phrasing.",
            "Prefer hook patterns such as: Almost nobody knows..., This changed everything..., Here's why people are talking about..., The moment that shocked everyone was..., or Most people completely missed.... Do not use one if the underlying claim would be misleading.",
            "Use exactly six scenes in this order: hook, context, escalation, twist, payoff, ending. The hook scene must be no longer than five seconds. Include a supported lesser-known or surprising detail in the twist when available.",
            "The full narration must be 110-150 words, remain clear at 1.0-1.25x playback, and end with a natural question that encourages viewers to comment without sounding like generic engagement bait.",
            "Return ordered scenes with unique IDs, visual keywords for every scene, and optional concise on-screen text. Scene narrations joined with single spaces must exactly equal fullNarration. The final scene narration must end with the exact endingQuestion.",
            "Do not invent events, quotations, private thoughts, accusations, or unsupported facts. For uncertain or disputed information, use qualifiers such as According to reports or Some people believe. Creative hooks are not evidence.",
            "Set wordCount to the exact whitespace-delimited word count of fullNarration. Set the duration near the requested target and within 45-60 seconds.",
            attempt ? "Repair the previous response. Strictly satisfy the JSON schema, retention structure, five-second hook, 110-150 word range, exact scene ordering, unique IDs, narration consistency, and final comment-provoking question." : "",
          ].filter(Boolean).join("\n"),
          config: {
            abortSignal: controller.signal,
            httpOptions: { timeout: requestTimeoutMs },
            responseMimeType: "application/json",
            responseJsonSchema: outputJsonSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            maxOutputTokens: 1_200,
            temperature: input.tone === "factual" ? 0.35 : 0.7,
          },
        });
        if (!response.text) throw new ScriptProviderError("Gemini returned an empty script.", "INVALID_RESPONSE");
        const content = generatedScriptContentSchema.parse(JSON.parse(response.text));
        const wordCount = countWords(content.fullNarration);
        if (wordCount < 110 || wordCount > 150) throw new ScriptProviderError("Gemini returned a script outside the target length.", "INVALID_RESPONSE");
        const joinedScenes = content.scenes.map((scene) => scene.narration).join(" ");
        if (joinedScenes !== content.fullNarration || !content.fullNarration.trim().endsWith("?") || !content.endingQuestion.trim().endsWith("?")) {
          throw new ScriptProviderError("Gemini returned a script without a consistent narrative ending question.", "INVALID_RESPONSE");
        }
        if (content.estimatedDurationSeconds < 45 || content.estimatedDurationSeconds > 60) throw new ScriptProviderError("Gemini returned a script outside the target duration.", "INVALID_RESPONSE");
        const requiredStructure = ["hook", "context", "escalation", "twist", "payoff", "ending"];
        if (content.scenes.length !== 6 || content.scenes.some((scene, index) => scene.section !== requiredStructure[index]) || content.scenes[0].estimatedDurationSeconds > 5) {
          throw new ScriptProviderError("Gemini returned a script outside the retention structure.", "INVALID_RESPONSE");
        }
        return generatedScriptSchema.parse({ ...content, wordCount, source: "gemini", generatedAt: new Date().toISOString() });
      } catch (error) {
        lastError = error;
        const status = statusOf(error);
        if (status === 429) throw new ScriptProviderError("Gemini is receiving too many requests.", "RATE_LIMITED");
        if (controller.signal.aborted) throw new ScriptProviderError(`Gemini took longer than ${Math.round(requestTimeoutMs / 1000)} seconds to respond.`, "TIMEOUT");
        if (status && status >= 400 && status < 500) break;
      } finally { clearTimeout(timeout); }
    }
    if (lastError instanceof ScriptProviderError) throw lastError;
    if (lastError instanceof z.ZodError || lastError instanceof SyntaxError) throw new ScriptProviderError("Gemini returned an invalid script.", "INVALID_RESPONSE");
    throw new ScriptProviderError("Gemini is temporarily unavailable.", "UNAVAILABLE");
  }
}
