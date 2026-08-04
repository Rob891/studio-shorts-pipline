import assert from "node:assert/strict";

import { MockScriptProvider } from "@/lib/ai/mock-script-provider";
import { MockStoryProvider } from "@/lib/ai/mock-story-provider";
import { famousPeopleCatalogue } from "@/lib/mock-data/famous-people";
import { getProjectProgress } from "@/lib/projects/project-progress";
import { createProject, parseStoredProject, withClips, withGeneratedNarration, withGeneratedPeople, withGeneratedScript, withGeneratedStories, withGeneratedTimeline, withSavedScript, withSavedTimeline, withSelectedPerson, withSelectedStory } from "@/lib/projects/project-state";
import { readProject, saveProject } from "@/lib/projects/project-storage";
import { draftTimelineSchema } from "@/lib/schemas/draft-timeline";
import { generatedNarrationSchema } from "@/lib/schemas/generated-narration";
import { projectClipSchema } from "@/lib/schemas/project-clip";
import { generateDraftTimeline } from "@/lib/timeline/generate-draft-timeline";
import { mergeCaptionWithNext, splitCaption } from "@/lib/timeline/generate-captions";
import { timelineIssues } from "@/lib/timeline/timeline-validation";

class MemoryStorage { private values = new Map<string, string>(); get length() { return this.values.size; } clear() { this.values.clear(); } getItem(key: string) { return this.values.get(key) ?? null; } key(index: number) { return [...this.values.keys()][index] ?? null; } removeItem(key: string) { this.values.delete(key); } setItem(key: string, value: string) { this.values.set(key, value); } }
const close = (a: number, b: number) => Math.abs(a - b) < 0.001;

async function verify() {
  Object.defineProperty(globalThis, "window", { value: { localStorage: new MemoryStorage() }, configurable: true });
  const person = famousPeopleCatalogue[0]; const stories = await new MockStoryProvider().discoverStories({ projectPrompt: "Create a short", person }); const story = stories.stories[0];
  const script = await new MockScriptProvider().generateScript({ person, story, targetDurationSeconds: 55, tone: "engaging", instruction: "generate" });
  const narration = generatedNarrationSchema.parse({ id: "5a963a44-c289-43ed-85c1-aea2872600a7", projectId: "demo", filename: "narration-abcdef123456.wav", audioUrl: "/api/voice/audio/demo/narration-abcdef123456.wav", voiceId: "af_heart", voiceName: "Heart", speed: 1, durationSeconds: 55.237, sampleRate: 24000, scriptId: script.id, scriptWordCount: script.wordCount, scriptSnapshot: script.fullNarration, generatedAt: new Date().toISOString(), provider: "kokoro" });
  const makeClip = (id: string, order: number, name: string, duration: number | null, assignedSceneId: string | null, notes = "") => projectClipSchema.parse({ id, projectId: "demo", originalFilename: `${name}.mp4`, filename: `clip-${id.replaceAll("-", "")}.mp4`, displayName: name, mimeType: "video/mp4", extension: "mp4", fileSizeBytes: 1000, durationSeconds: duration, width: 1080, height: 1920, aspectRatio: 0.5625, frameRate: 30, hasAudio: false, order, notes, assignedSceneId, source: "upload", uploadedAt: new Date().toISOString() });
  const assigned = makeClip("11111111-1111-4111-8111-111111111111", 2, "Assigned opening", 2, script.scenes[0].id);
  const keyword = makeClip("22222222-2222-4222-8222-222222222222", 1, script.scenes[1].visualKeywords[0], 3, null, "supporting visual");
  const fallback = makeClip("33333333-3333-4333-8333-333333333333", 3, "General footage", null, null);
  const clips = [keyword, assigned, fallback];
  const timeline = generateDraftTimeline({ projectId: "demo", script, narration, clips }); draftTimelineSchema.parse(timeline);
  assert.ok(close(timeline.durationSeconds, narration.durationSeconds)); assert.ok(close(timeline.sceneTimings.at(-1)!.endTimeSeconds, narration.durationSeconds));
  timeline.sceneTimings.forEach((scene, index) => { assert.ok(scene.durationSeconds > 0); if (index) assert.ok(close(scene.startTimeSeconds, timeline.sceneTimings[index - 1].endTimeSeconds)); const segments = timeline.clips.filter((clip) => clip.sceneId === scene.sceneId).sort((a, b) => a.startTimeSeconds - b.startTimeSeconds); assert.ok(segments.length); assert.ok(close(segments[0].startTimeSeconds, scene.startTimeSeconds)); assert.ok(close(segments.at(-1)!.startTimeSeconds + segments.at(-1)!.durationSeconds, scene.endTimeSeconds)); });
  assert.equal(timeline.clips.find((clip) => clip.sceneId === script.scenes[0].id)?.projectClipId, assigned.id, "manual assignment should win");
  assert.deepEqual(new Set(timeline.clips.map((clip) => clip.projectClipId)), new Set(clips.map((clip) => clip.id)), "every provided clip should appear in the timeline");
  const repeat = generateDraftTimeline({ projectId: "demo", script, narration, clips }); assert.deepEqual(repeat.clips.map((clip) => [clip.sceneId, clip.projectClipId, clip.durationSeconds]), timeline.clips.map((clip) => [clip.sceneId, clip.projectClipId, clip.durationSeconds]), "matching must be deterministic");
  const reused = generateDraftTimeline({ projectId: "demo", script, narration, clips: [assigned] }); assert.ok(new Set(reused.clips.map((clip) => clip.projectClipId)).size === 1); reused.clips.forEach((segment) => assert.ok(segment.sourceEndSeconds <= 2));
  const longSource = makeClip("44444444-4444-4444-8444-444444444444", 1, "Long source", 120, null); const sequential = generateDraftTimeline({ projectId: "demo", script, narration, clips: [longSource] }); assert.equal(sequential.clips[0].sourceStartSeconds, 0); sequential.clips.slice(1).forEach((segment, index) => assert.ok(close(segment.sourceStartSeconds, sequential.clips[index].sourceEndSeconds), "reused long footage should continue from the previous source endpoint")); assert.ok(sequential.clips.at(-1)!.sourceEndSeconds > sequential.clips[0].sourceEndSeconds, "reused footage should advance through the source");
  timeline.captions.forEach((caption, index) => { assert.ok(caption.endTimeSeconds > caption.startTimeSeconds); assert.ok(caption.endTimeSeconds <= narration.durationSeconds); if (index) assert.ok(caption.startTimeSeconds >= timeline.captions[index - 1].endTimeSeconds); caption.words.forEach((word, wordIndex) => { assert.ok(word.endTimeSeconds > word.startTimeSeconds); if (wordIndex) assert.ok(word.startTimeSeconds >= caption.words[wordIndex - 1].endTimeSeconds); }); });
  const split = splitCaption(timeline.captions, timeline.captions[0].id); assert.equal(split.length, timeline.captions.length + 1); const merged = mergeCaptionWithNext(split, split[0].id); assert.equal(merged.length, timeline.captions.length);

  let project = createProject("demo", "Create a short"); project = withGeneratedPeople(project, famousPeopleCatalogue.slice(0, 5), new Date().toISOString()); project = withSelectedPerson(project, person); project = withGeneratedStories(project, stories.stories, stories.generatedAt); project = withSelectedStory(project, story); project = withGeneratedScript(project, script); project = withSavedScript(project, script.fullNarration); project = withGeneratedNarration(project, narration); project = withClips(project, clips); project = withGeneratedTimeline(project, timeline); assert.equal(project.draftTimelineSavedAt, null); project = withSavedTimeline(project, timeline); assert.equal(project.status, "timeline-saved"); assert.equal(getProjectProgress(project).completedThrough, 6);
  saveProject(project); assert.deepEqual(readProject("demo")?.draftTimeline, project.draftTimeline);
  assert.equal(timelineIssues(project).length, 0); assert.ok(timelineIssues({ ...project, clips: clips.slice(1) }).some((issue) => issue.includes("missing"))); assert.ok(timelineIssues({ ...project, clips: clips.map((clip) => clip.id === assigned.id ? { ...clip, assignedSceneId: null } : clip) }).some((issue) => issue.includes("assignment")));
  const incompleteTimeline = { ...timeline, clips: timeline.clips.filter((segment) => segment.projectClipId !== fallback.id) }; assert.ok(timelineIssues({ ...project, draftTimeline: incompleteTimeline }).some((issue) => issue.includes("not included")));
  const changedScript = { ...project.script!, fullNarration: `${project.script!.fullNarration} Updated.` }; assert.ok(timelineIssues({ ...project, script: changedScript }).some((issue) => issue.includes("script")));
  const legacy = parseStoredProject({ id: "legacy", originalPrompt: "Legacy", status: "created", currentStep: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, "legacy"); assert.ok(legacy); assert.equal(legacy.draftTimeline, null); assert.equal(legacy.draftTimelineSavedAt, null);
  console.log("Phase 5A verification passed: timing, matching, reuse, trimming, captions, persistence, migration, outdated detection, and progress.");
}
void verify();
