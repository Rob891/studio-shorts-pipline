import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";

import { StoryProviderError } from "@/lib/ai/story-provider";
import type { DiscoverStoriesInput, StoryProvider } from "@/lib/ai/story-provider";
import { storyIdeasSchema, storyTones } from "@/lib/schemas/story-idea";

const outputJsonSchema = z.toJSONSchema(storyIdeasSchema, { target: "draft-7" }) as Record<string, unknown>;
delete outputJsonSchema.$schema;

function statusOf(error: unknown) {
  if (!error || typeof error !== "object") return undefined;
  if ("status" in error && typeof error.status === "number") return error.status;
  if ("code" in error && typeof error.code === "number") return error.code;
  return undefined;
}

function storyTimeoutMs() {
  const configured = Number(process.env.GEMINI_STORY_TIMEOUT_MS ?? 60_000);
  return Number.isFinite(configured) ? Math.min(120_000, Math.max(30_000, Math.round(configured))) : 60_000;
}

export class GeminiStoryProvider implements StoryProvider {
  private readonly client: GoogleGenAI;
  constructor(apiKey: string, private readonly model = "gemini-3.1-flash-lite") {
    if (!apiKey.trim()) throw new StoryProviderError("Gemini is not configured.", "CONFIGURATION");
    this.client = new GoogleGenAI({ apiKey });
  }

  async discoverStories({ projectPrompt, person, excludeIds = [] }: DiscoverStoriesInput) {
    let lastError: unknown;
    const excluded = new Set(excludeIds);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const controller = new AbortController();
      const requestTimeoutMs = storyTimeoutMs();
      const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
      try {
        const response = await this.client.models.generateContent({
          model: this.model,
          contents: [
            "Create exactly five distinct, factual, high-retention story concepts for 45-60 second vertical videos.",
            `Original project prompt: ${JSON.stringify(projectPrompt)}`,
            `Selected person: ${JSON.stringify(person)}`,
            `Allowed tones: ${storyTones.join(", ")}. Each idea needs a strong hook, concise summary, retention rationale, 3-5 chronological beats, duration, and research keywords.`,
            "Use lowercase kebab-case IDs prefixed with the person's ID. Never invent quotes, events, or allegations; qualify uncertainty.",
            excludeIds.length ? `Do not return these story IDs: ${excludeIds.join(", ")}.` : "",
            attempt ? "The previous response was invalid. Strictly follow the schema, uniqueness, exclusions, and exactly-five requirement." : "",
          ].filter(Boolean).join("\n"),
          config: { abortSignal: controller.signal, httpOptions: { timeout: requestTimeoutMs }, responseMimeType: "application/json", responseJsonSchema: outputJsonSchema, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL }, maxOutputTokens: 2_200, temperature: 0.65 },
        });
        if (!response.text) throw new StoryProviderError("Gemini returned no story ideas.", "INVALID_RESPONSE");
        const stories = storyIdeasSchema.parse(JSON.parse(response.text));
        const ids = stories.map((story) => story.id);
        if (new Set(ids).size !== 5 || ids.some((id) => excluded.has(id))) throw new StoryProviderError("Gemini returned duplicate or excluded stories.", "INVALID_RESPONSE");
        return { stories, source: "gemini" as const, generatedAt: new Date().toISOString() };
      } catch (error) {
        lastError = error;
        const status = statusOf(error);
        if (status === 429) throw new StoryProviderError("Gemini is receiving too many requests. Wait a moment and retry.", "RATE_LIMITED");
        if (controller.signal.aborted) throw new StoryProviderError(`Gemini took longer than ${Math.round(requestTimeoutMs / 1000)} seconds to respond.`, "TIMEOUT");
        if (status && status >= 400 && status < 500) break;
      } finally { clearTimeout(timeout); }
    }
    if (lastError instanceof StoryProviderError) throw lastError;
    if (lastError instanceof z.ZodError || lastError instanceof SyntaxError) throw new StoryProviderError("Gemini returned an unexpected story response. Please retry.", "INVALID_RESPONSE");
    throw new StoryProviderError("Gemini is temporarily unavailable. Please try again.", "UNAVAILABLE");
  }
}
