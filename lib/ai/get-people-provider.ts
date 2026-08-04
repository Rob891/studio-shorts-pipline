import { GeminiPeopleProvider } from "@/lib/ai/gemini-people-provider";
import { peopleProvider as mockPeopleProvider } from "@/lib/ai/mock-people-provider";
import { PeopleProviderError } from "@/lib/ai/people-provider";
import type { PeopleProvider } from "@/lib/ai/people-provider";

export function getPeopleProvider(): PeopleProvider {
  const provider = process.env.PEOPLE_PROVIDER?.trim().toLowerCase() || "mock";
  if (provider === "mock") return mockPeopleProvider;
  if (provider === "gemini") {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new PeopleProviderError("Gemini is not configured on this server.", "CONFIGURATION");
    return new GeminiPeopleProvider(apiKey, process.env.GEMINI_PEOPLE_MODEL || "gemini-3.1-flash-lite");
  }
  throw new PeopleProviderError("The selected people provider is not supported.", "CONFIGURATION");
}

export async function discoverPeopleWithFallback(input: Parameters<PeopleProvider["discoverPeople"]>[0]) {
  try {
    return await getPeopleProvider().discoverPeople(input);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "UNKNOWN";
    console.warn("[people-generation] Gemini failed; using the validated mock fallback.", { code });
    return mockPeopleProvider.discoverPeople(input);
  }
}
