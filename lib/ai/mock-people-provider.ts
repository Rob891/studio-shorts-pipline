import { famousPeopleCatalogue } from "@/lib/mock-data/famous-people";
import { famousPeopleSchema } from "@/lib/schemas/famous-person";
import type { DiscoverPeopleInput, PeopleDiscoveryResponse, PeopleProvider } from "@/lib/ai/people-provider";

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

export class MockPeopleProvider implements PeopleProvider {
  async discoverPeople({ prompt, excludeIds = [] }: DiscoverPeopleInput): Promise<PeopleDiscoveryResponse> {
    if (!prompt.trim()) throw new Error("A prompt is required.");
    await new Promise((resolve) => setTimeout(resolve, 650));

    const excluded = new Set(excludeIds);
    const preferred = famousPeopleCatalogue.filter((person) => !excluded.has(person.id));
    const candidates = preferred.length >= 5 ? preferred : famousPeopleCatalogue;
    const people = famousPeopleSchema.parse(shuffle(candidates).slice(0, 5));

    return { people, source: "mock", generatedAt: new Date().toISOString() };
  }
}

export const peopleProvider: PeopleProvider = new MockPeopleProvider();
