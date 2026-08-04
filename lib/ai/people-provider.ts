import type { PeopleDiscoveryResponse } from "@/lib/schemas/people-discovery";

export type { PeopleDiscoveryResponse } from "@/lib/schemas/people-discovery";

export type DiscoverPeopleInput = {
  prompt: string;
  excludeIds?: string[];
};

export interface PeopleProvider {
  discoverPeople(input: DiscoverPeopleInput): Promise<PeopleDiscoveryResponse>;
}

export class PeopleProviderError extends Error {
  constructor(message: string, public readonly code: "CONFIGURATION" | "TIMEOUT" | "RATE_LIMITED" | "INVALID_RESPONSE" | "UNAVAILABLE") {
    super(message);
    this.name = "PeopleProviderError";
  }
}
