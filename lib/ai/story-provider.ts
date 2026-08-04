import type { FamousPerson } from "@/lib/schemas/famous-person";
import type { StoryDiscoveryResponse } from "@/lib/schemas/story-discovery";

export type DiscoverStoriesInput = {
  projectPrompt: string;
  person: FamousPerson;
  excludeIds?: string[];
};

export interface StoryProvider {
  discoverStories(input: DiscoverStoriesInput): Promise<StoryDiscoveryResponse>;
}

export class StoryProviderError extends Error {
  constructor(message: string, public readonly code: "CONFIGURATION" | "TIMEOUT" | "RATE_LIMITED" | "INVALID_RESPONSE" | "UNAVAILABLE") {
    super(message);
    this.name = "StoryProviderError";
  }
}
