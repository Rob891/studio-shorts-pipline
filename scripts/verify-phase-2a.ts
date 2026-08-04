import assert from "node:assert/strict";

import { MockPeopleProvider } from "@/lib/ai/mock-people-provider";
import { famousPersonSchema, famousPeopleSchema } from "@/lib/schemas/famous-person";
import { createProject, parseStoredProject, withGeneratedPeople, withSelectedPerson } from "@/lib/projects/project-state";
import { readProject, saveProject } from "@/lib/projects/project-storage";

class MemoryStorage {
  private values = new Map<string, string>();
  get length() { return this.values.size; }
  clear() { this.values.clear(); }
  getItem(key: string) { return this.values.get(key) ?? null; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) { this.values.set(key, value); }
}

const localStorage = new MemoryStorage();
Object.defineProperty(globalThis, "window", { value: { localStorage }, configurable: true });

async function verify() {
const provider = new MockPeopleProvider();
const first = await provider.discoverPeople({ prompt: "Top 5 famous people for a short video" });
assert.equal(first.people.length, 5, "provider must return exactly five people");
assert.equal(new Set(first.people.map((person) => person.id)).size, 5, "provider results must be unique");
famousPeopleSchema.parse(first.people);
first.people.forEach((person) => famousPersonSchema.parse(person));

const second = await provider.discoverPeople({ prompt: "Top 5 famous people for a short video", excludeIds: first.people.map((person) => person.id) });
assert.equal(second.people.length, 5, "regeneration must return exactly five people");
assert.equal(second.people.some((person) => first.people.some((existing) => existing.id === person.id)), false, "excluded IDs should be respected when enough alternatives exist");

const legacy = { id: "legacy", prompt: "Five inspiring public figures", status: "draft", createdAt: new Date().toISOString() };
const migrated = parseStoredProject(legacy, "legacy");
assert.ok(migrated, "a valid Phase 1 project should migrate");
assert.deepEqual(migrated.people, []);
assert.equal(migrated.selectedPerson, null);
assert.equal(migrated.status, "created");
assert.equal(migrated.currentStep, 1);

const project = createProject("demo", "Top 5 famous people for a short video");
const generated = withGeneratedPeople(project, first.people, first.generatedAt);
const selected = withSelectedPerson(generated, first.people[0]);
saveProject(selected);
assert.equal(readProject("demo")?.selectedPerson?.id, first.people[0].id, "selection should persist through storage");

const regenerated = withGeneratedPeople(selected, second.people, second.generatedAt);
assert.equal(regenerated.selectedPerson, null, "regeneration should clear the selected person");
assert.equal(regenerated.status, "people-generated");

console.log("Phase 2A verification passed: provider, schema, migration, persistence, and regeneration state.");
}

void verify();
