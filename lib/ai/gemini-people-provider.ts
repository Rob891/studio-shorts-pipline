import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";

import { PeopleProviderError } from "@/lib/ai/people-provider";
import type { DiscoverPeopleInput, PeopleDiscoveryResponse, PeopleProvider } from "@/lib/ai/people-provider";
import { famousPeopleSchema, famousPersonCategories } from "@/lib/schemas/famous-person";

const outputJsonSchema = z.toJSONSchema(famousPeopleSchema, { target: "draft-7" }) as Record<string, unknown>;
delete outputJsonSchema.$schema;

function errorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  if ("status" in error && typeof error.status === "number") return error.status;
  if ("code" in error && typeof error.code === "number") return error.code;
  return undefined;
}

export class GeminiPeopleProvider implements PeopleProvider {
  private readonly client: GoogleGenAI;

  constructor(apiKey: string, private readonly model = "gemini-3.1-flash-lite") {
    if (!apiKey.trim()) throw new PeopleProviderError("Gemini is not configured.", "CONFIGURATION");
    this.client = new GoogleGenAI({ apiKey });
  }

  async discoverPeople({ prompt, excludeIds = [] }: DiscoverPeopleInput): Promise<PeopleDiscoveryResponse> {
    const excluded = new Set(excludeIds);
    let lastError: unknown;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const controller = new AbortController();
      const configuredTimeout = Number(process.env.GEMINI_PEOPLE_TIMEOUT_MS ?? 60_000);
      const requestTimeoutMs = Number.isFinite(configuredTimeout) ? Math.min(120_000, Math.max(30_000, Math.round(configuredTimeout))) : 60_000;
      const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
      try {
        const response = await this.client.models.generateContent({
          model: this.model,
          contents: [
            "Select exactly five distinct famous people for short-form educational entertainment videos.",
            `Creator request: ${JSON.stringify(prompt)}`,
            `Return exactly five distinct people. Allowed categories: ${famousPersonCategories.join(", ")}.`,
            "Use lowercase kebab-case IDs. Provide concise factual context, audience interest, a specific story angle, and 3-5 search keywords.",
            "Do not claim the people are verified as currently trending. Do not include image URLs.",
            excludeIds.length ? `Do not return any of these IDs: ${excludeIds.join(", ")}.` : "",
            attempt ? "The previous output was invalid. Strictly follow the schema, uniqueness, exclusion, and exactly-five requirements." : "",
          ].filter(Boolean).join("\n"),
          config: {
            abortSignal: controller.signal,
            httpOptions: { timeout: requestTimeoutMs },
            responseMimeType: "application/json",
            responseJsonSchema: outputJsonSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            maxOutputTokens: 1_800,
            temperature: 0.6,
          },
        });

        if (!response.text) throw new PeopleProviderError("Gemini returned no usable results.", "INVALID_RESPONSE");
        const parsedJson: unknown = JSON.parse(response.text);
        const people = famousPeopleSchema.parse(parsedJson);
        const ids = people.map((person) => person.id);
        if (new Set(ids).size !== 5 || ids.some((id) => excluded.has(id))) {
          throw new PeopleProviderError("Gemini returned duplicate or excluded results.", "INVALID_RESPONSE");
        }
        return { people, source: "gemini", generatedAt: new Date().toISOString() };
      } catch (error) {
        lastError = error;
        const status = errorStatus(error);
        if (status === 429) throw new PeopleProviderError("Gemini is receiving too many requests. Please wait a moment and retry.", "RATE_LIMITED");
        if (controller.signal.aborted) throw new PeopleProviderError(`Gemini took longer than ${Math.round(requestTimeoutMs / 1000)} seconds to respond.`, "TIMEOUT");
        if (status && status >= 400 && status < 500) break;
      } finally {
        clearTimeout(timeout);
      }
    }

    if (lastError instanceof PeopleProviderError) throw lastError;
    if (lastError instanceof z.ZodError || lastError instanceof SyntaxError) throw new PeopleProviderError("Gemini returned an unexpected response. Please retry.", "INVALID_RESPONSE");
    throw new PeopleProviderError("Gemini is temporarily unavailable. Please try again.", "UNAVAILABLE");
  }
}
