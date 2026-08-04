import { GeminiScriptProvider } from "@/lib/ai/gemini-script-provider";
import { mockScriptProvider } from "@/lib/ai/mock-script-provider";
import type { GenerateScriptInput } from "@/lib/ai/script-provider";

export async function generateScriptWithFallback(input: GenerateScriptInput) {
  const provider = (process.env.SCRIPT_PROVIDER || process.env.STORY_PROVIDER || process.env.PEOPLE_PROVIDER || "mock").trim().toLowerCase();
  if (provider === "mock") return mockScriptProvider.generateScript(input);
  if (provider === "gemini" && process.env.GEMINI_API_KEY) {
    try {
      return await new GeminiScriptProvider(
        process.env.GEMINI_API_KEY,
        process.env.GEMINI_SCRIPT_MODEL || process.env.GEMINI_MODEL || "gemini-3.1-flash-lite",
      ).generateScript(input);
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "UNKNOWN";
      console.warn("[script-generation] Gemini failed; using the validated mock fallback.", { code, instruction: input.instruction });
      return mockScriptProvider.generateScript(input);
    }
  }
  return mockScriptProvider.generateScript(input);
}
