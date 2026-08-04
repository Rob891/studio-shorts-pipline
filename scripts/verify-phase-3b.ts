import assert from "node:assert/strict";

import { generateScriptWithFallback } from "@/lib/ai/get-script-provider";
import { MockScriptProvider } from "@/lib/ai/mock-script-provider";
import { famousPeopleCatalogue } from "@/lib/mock-data/famous-people";
import { createProject, parseStoredProject, withGeneratedPeople, withGeneratedScript, withGeneratedStories, withSavedScript, withSelectedPerson, withSelectedStory } from "@/lib/projects/project-state";
import { readProject, saveProject } from "@/lib/projects/project-storage";
import { countWords, generatedScriptSchema } from "@/lib/schemas/generated-script";
import { MockStoryProvider } from "@/lib/ai/mock-story-provider";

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
  const storyResult = await new MockStoryProvider().discoverStories({ projectPrompt: "Create an inspiring short", person });
  const story = storyResult.stories[0];
  const input = { person, story, targetDurationSeconds: 55, tone: "engaging" as const, instruction: "generate" as const };
  const provider = new MockScriptProvider();
  const script = await provider.generateScript(input);
  generatedScriptSchema.parse(script);
  assert.ok(script.wordCount >= 110 && script.wordCount <= 150, "script should target 110-150 words");
  assert.equal(script.wordCount, countWords(script.fullNarration));
  assert.ok(script.scenes.length >= 5 && script.scenes.length <= 8);
  assert.equal(new Set(script.scenes.map((scene) => scene.id)).size, script.scenes.length);
  script.scenes.forEach((scene, index) => assert.equal(scene.order, index + 1));
  assert.deepEqual(script.scenes.map((scene) => scene.section), ["hook", "context", "escalation", "twist", "payoff", "ending"]);
  assert.ok(script.scenes[0].estimatedDurationSeconds <= 5, "hook must fit within five seconds");
  assert.ok(script.fullNarration.trim().endsWith("?"), "script should end with a comment-provoking question");

  const regenerated = await provider.generateScript({ ...input, instruction: "regenerate", currentScript: script.fullNarration });
  assert.notEqual(regenerated.id, script.id, "regeneration should create a new script record");

  const previousProvider = process.env.SCRIPT_PROVIDER;
  const previousKey = process.env.GEMINI_API_KEY;
  process.env.SCRIPT_PROVIDER = "gemini";
  delete process.env.GEMINI_API_KEY;
  const fallback = await generateScriptWithFallback(input);
  assert.equal(fallback.source, "mock", "missing Gemini configuration should fall back to mock");
  if (previousProvider === undefined) delete process.env.SCRIPT_PROVIDER; else process.env.SCRIPT_PROVIDER = previousProvider;
  if (previousKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previousKey;

  const legacy = parseStoredProject({ id: "old", originalPrompt: "An older valid project", status: "created", currentStep: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, "old");
  assert.ok(legacy);
  assert.equal(legacy.script, null);
  assert.equal(legacy.scriptDraft, null);
  assert.equal(legacy.scriptGeneratedAt, null);

  let project = createProject("demo", "Create an inspiring short");
  project = withGeneratedPeople(project, famousPeopleCatalogue.slice(0, 5), new Date().toISOString());
  project = withSelectedPerson(project, person);
  project = withGeneratedStories(project, storyResult.stories, storyResult.generatedAt);
  project = withSelectedStory(project, story);
  project = withGeneratedScript(project, script);
  const edited = `${script.fullNarration} Verify every detail before publishing.`;
  project = withSavedScript(project, edited);
  saveProject(project);
  const stored = readProject("demo");
  assert.equal(stored?.scriptDraft, edited);
  assert.equal(stored?.script?.fullNarration, edited);
  assert.equal(stored?.status, "script-saved");
  console.log("Phase 3B verification passed: schema, length, scenes, fallback, migration, regeneration, editing, and persistence.");
}

void verify();
