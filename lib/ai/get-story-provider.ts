import { GeminiStoryProvider } from "@/lib/ai/gemini-story-provider";
import { mockStoryProvider } from "@/lib/ai/mock-story-provider";
import { StoryProviderError } from "@/lib/ai/story-provider";
import type { StoryProvider } from "@/lib/ai/story-provider";
import type { DiscoverStoriesInput } from "@/lib/ai/story-provider";

export function getStoryProvider(): StoryProvider {
  const provider = (process.env.STORY_PROVIDER || process.env.PEOPLE_PROVIDER || "mock").trim().toLowerCase();
  if (provider === "mock") return mockStoryProvider;
  if (provider === "gemini") {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new StoryProviderError("Gemini is not configured on this server.", "CONFIGURATION");
    return new GeminiStoryProvider(key, process.env.GEMINI_STORY_MODEL || "gemini-3.1-flash-lite");
  }
  throw new StoryProviderError("The selected story provider is not supported.", "CONFIGURATION");
}

export async function discoverStoriesWithFallback(input: DiscoverStoriesInput) {
  try {
    return await getStoryProvider().discoverStories(input);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "UNKNOWN";
    console.warn("[story-generation] Gemini failed; using the validated mock fallback.", { code });
    return mockStoryProvider.discoverStories(input);
  }
}
