import assert from "node:assert/strict";

import { MockScriptProvider } from "@/lib/ai/mock-script-provider";
import { MockStoryProvider } from "@/lib/ai/mock-story-provider";
import { famousPeopleCatalogue } from "@/lib/mock-data/famous-people";
import {
  createProject,
  isNarrationCurrent,
  parseStoredProject,
  withGeneratedNarration,
  withGeneratedPeople,
  withGeneratedScript,
  withGeneratedStories,
  withoutNarration,
  withSavedScript,
  withSelectedPerson,
  withSelectedStory,
  withVoiceSettings,
} from "@/lib/projects/project-state";
import { readProject, saveProject } from "@/lib/projects/project-storage";
import { generatedNarrationSchema } from "@/lib/schemas/generated-narration";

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
  const now = new Date().toISOString();
  const legacy = parseStoredProject({ id: "legacy", originalPrompt: "A legacy project", status: "created", currentStep: 1, createdAt: now, updatedAt: now }, "legacy");
  assert.ok(legacy);
  assert.equal(legacy.narration, null);
  assert.deepEqual(legacy.voiceSettings, { voiceId: "af_heart", speed: 1 });
  assert.equal(legacy.narrationGeneratedAt, null);

  const person = famousPeopleCatalogue[0];
  const storyResult = await new MockStoryProvider().discoverStories({ projectPrompt: "Create a short", person });
  const story = storyResult.stories[0];
  const script = await new MockScriptProvider().generateScript({ person, story, targetDurationSeconds: 55, tone: "engaging", instruction: "generate" });
  let project = createProject("demo", "Create a short");
  project = withGeneratedPeople(project, famousPeopleCatalogue.slice(0, 5), now);
  project = withSelectedPerson(project, person);
  project = withGeneratedStories(project, storyResult.stories, storyResult.generatedAt);
  project = withSelectedStory(project, story);
  project = withGeneratedScript(project, script);
  project = withSavedScript(project, script.fullNarration);
  project = withVoiceSettings(project, { voiceId: "bm_george", speed: 1.1 });
  assert.deepEqual(project.voiceSettings, { voiceId: "bm_george", speed: 1.1 });
  assert.equal(project.narration, null, "changing settings must not fabricate or auto-generate narration");

  const narration = generatedNarrationSchema.parse({
    id: "41f5cc01-22b1-4fc3-90b9-f8560b07fd60",
    projectId: project.id,
    filename: "narration-abcdef123456.wav",
    audioUrl: "/api/voice/audio/demo/narration-abcdef123456.wav",
    voiceId: "bm_george",
    voiceName: "George",
    speed: 1.1,
    durationSeconds: 48.2,
    sampleRate: 24000,
    scriptId: script.id,
    scriptWordCount: project.script?.wordCount,
    scriptSnapshot: project.script?.fullNarration,
    generatedAt: now,
    provider: "kokoro",
  });
  project = withGeneratedNarration(project, narration);
  assert.equal(project.status, "voice-generated");
  assert.ok(isNarrationCurrent(project));
  saveProject(project);
  assert.deepEqual(readProject("demo")?.narration, narration, "narration metadata must persist");

  project = withSavedScript(project, `${project.script?.fullNarration} One verified update.`);
  assert.ok(project.narration, "editing a script must retain the playable prior narration");
  assert.equal(isNarrationCurrent(project), false, "edited saved script must make narration outdated");
  project = withoutNarration(project);
  assert.equal(project.narration, null);
  assert.equal(project.status, "script-saved");

  console.log("Phase 4A verification passed: schema, migration, settings, persistence, outdated detection, and metadata removal.");
}

void verify();
