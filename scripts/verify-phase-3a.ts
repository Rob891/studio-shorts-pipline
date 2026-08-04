import assert from "node:assert/strict";

import { MockStoryProvider } from "@/lib/ai/mock-story-provider";
import { famousPeopleCatalogue } from "@/lib/mock-data/famous-people";
import { createProject, parseStoredProject, withGeneratedPeople, withGeneratedStories, withSelectedPerson, withSelectedStory } from "@/lib/projects/project-state";
import { readProject, saveProject } from "@/lib/projects/project-storage";
import { storyIdeasSchema } from "@/lib/schemas/story-idea";

class MemoryStorage {
  private values = new Map<string, string>();
  get length() { return this.values.size; }
  clear() { this.values.clear(); }
  getItem(key: string) { return this.values.get(key) ?? null; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) { this.values.set(key, value); }
}

async function verify() {
  Object.defineProperty(globalThis, "window", { value: { localStorage: new MemoryStorage() }, configurable: true });
  const person = famousPeopleCatalogue[0];
  const provider = new MockStoryProvider();
  const input = { projectPrompt: "Tell an inspiring short-form story", person };
  const first = await provider.discoverStories(input);
  assert.equal(first.stories.length, 5, "provider must return exactly five stories");
  assert.equal(new Set(first.stories.map((story) => story.id)).size, 5, "story IDs must be unique");
  storyIdeasSchema.parse(first.stories);

  const second = await provider.discoverStories({ ...input, excludeIds: first.stories.map((story) => story.id) });
  assert.equal(second.stories.length, 5);
  assert.equal(second.stories.some((story) => first.stories.some((existing) => existing.id === story.id)), false, "excluded stories should be respected");

  const oldProject = parseStoredProject({ id: "old", originalPrompt: "A valid older project", people: [], selectedPerson: null, status: "created", currentStep: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, "old");
  assert.ok(oldProject);
  assert.deepEqual(oldProject.stories, []);
  assert.equal(oldProject.selectedStory, null);

  let project = createProject("demo", input.projectPrompt);
  project = withGeneratedPeople(project, famousPeopleCatalogue.slice(0, 5), new Date().toISOString());
  project = withSelectedPerson(project, person);
  project = withGeneratedStories(project, first.stories, first.generatedAt);
  project = withSelectedStory(project, first.stories[0]);
  saveProject(project);
  assert.equal(readProject("demo")?.selectedStory?.id, first.stories[0].id, "story selection should persist");

  const regenerated = withGeneratedStories(project, second.stories, second.generatedAt);
  assert.equal(regenerated.selectedStory, null, "regeneration should clear the selected story");
  assert.equal(regenerated.status, "stories-generated");
  console.log("Phase 3A verification passed: stories, exclusions, migration, persistence, and regeneration state.");
}

void verify();
