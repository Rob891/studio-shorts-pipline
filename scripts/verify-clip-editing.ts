import assert from "node:assert/strict";

import { draftTimelineSchema } from "@/lib/schemas/draft-timeline";
import { moveTimelineClip, replaceTimelineClip, resetTimelineClip } from "@/lib/timeline/edit-timeline";

const now = new Date().toISOString();
const baseline = draftTimelineSchema.parse({
  id: "f6609de2-7634-4e46-b881-e2303bcb72a4", projectId: "demo", narrationId: "5a963a44-c289-43ed-85c1-aea2872600a7", scriptId: "script-test", width: 1080, height: 1920, fps: 30, durationSeconds: 10,
  sceneTimings: [{ sceneId: "scene-1", order: 1, startTimeSeconds: 0, durationSeconds: 10, endTimeSeconds: 10 }],
  clips: [
    { id: "segment-1", projectClipId: "11111111-1111-4111-8111-111111111111", sceneId: "scene-1", order: 1, startTimeSeconds: 0, durationSeconds: 5, sourceStartSeconds: 0, sourceEndSeconds: 5, fit: "cover", positionX: 0, positionY: 0, scale: 1, muted: true, transition: "cut", transitionDurationSeconds: 0 },
    { id: "segment-2", projectClipId: "22222222-2222-4222-8222-222222222222", sceneId: "scene-1", order: 2, startTimeSeconds: 5, durationSeconds: 5, sourceStartSeconds: 0, sourceEndSeconds: 5, fit: "cover", positionX: 0, positionY: 0, scale: 1, muted: true, transition: "cut", transitionDurationSeconds: 0 },
  ],
  captions: [{ id: "caption-1", sceneId: "scene-1", text: "Focused editor test", generatedText: "Focused editor test", startTimeSeconds: 0, endTimeSeconds: 10, words: [{ id: "word-1", text: "Focused", startTimeSeconds: 0, endTimeSeconds: 3 }, { id: "word-2", text: "editor", startTimeSeconds: 3, endTimeSeconds: 6 }, { id: "word-3", text: "test", startTimeSeconds: 6, endTimeSeconds: 10 }] }],
  captionStyle: { preset: "bold", enabled: true, fontSize: 64, fontWeight: 800, maximumWords: 5, verticalPosition: 72, textAlign: "center", textTransform: "none", backgroundVisible: true, shadowVisible: true, highlightMode: "current-word" },
  clipAssignmentSnapshot: { "11111111-1111-4111-8111-111111111111": null, "22222222-2222-4222-8222-222222222222": null }, generatedAt: now, updatedAt: now, version: 1,
});

let edited = replaceTimelineClip(baseline, "segment-1", { projectClipId: "22222222-2222-4222-8222-222222222222", sourceStartSeconds: 0.5, sourceEndSeconds: 4.5, fit: "contain", positionX: 18, positionY: -12, scale: 1.35, muted: false, transition: "crossfade", transitionDurationSeconds: 0.25 });
const selected = edited.clips[0];
assert.deepEqual({ projectClipId: selected.projectClipId, sourceStart: selected.sourceStartSeconds, sourceEnd: selected.sourceEndSeconds, fit: selected.fit, x: selected.positionX, y: selected.positionY, scale: selected.scale, muted: selected.muted, transition: selected.transition, transitionDuration: selected.transitionDurationSeconds }, { projectClipId: "22222222-2222-4222-8222-222222222222", sourceStart: 0.5, sourceEnd: 4.5, fit: "contain", x: 18, y: -12, scale: 1.35, muted: false, transition: "crossfade", transitionDuration: 0.25 });
assert.equal(baseline.clips[0].fit, "cover", "editing must not mutate the baseline");
draftTimelineSchema.parse(edited);

edited = replaceTimelineClip(edited, "segment-1", { scale: 1.8 });
edited = replaceTimelineClip(edited, "segment-1", { positionX: -20 });
assert.deepEqual([edited.clips[0].scale, edited.clips[0].positionX, edited.clips[0].fit], [1.8, -20, "contain"], "sequential controls must preserve prior adjustments");

const moved = moveTimelineClip(edited, "segment-1", 1);
assert.deepEqual(moved.clips.filter((clip) => clip.sceneId === "scene-1").sort((a, b) => a.order - b.order).map((clip) => [clip.id, clip.startTimeSeconds, clip.order]), [["segment-2", 0, 1], ["segment-1", 5, 2]]);
draftTimelineSchema.parse(moved);

const reset = resetTimelineClip(edited, "segment-1", baseline);
assert.deepEqual(reset.clips.find((clip) => clip.id === "segment-1"), baseline.clips.find((clip) => clip.id === "segment-1"), "reset must restore media, trims, framing, audio, and transition");
assert.deepEqual(draftTimelineSchema.parse(JSON.parse(JSON.stringify(reset))), reset, "edited state must survive serialization and refresh");

const invalid = replaceTimelineClip(baseline, "segment-1", { sourceStartSeconds: 5, sourceEndSeconds: 4 });
assert.equal(draftTimelineSchema.safeParse(invalid).success, false, "invalid trim ranges must be rejected");

console.log("Focused clip-editing verification passed: replacement, trims, fit, position, scale, mute, transition, sequential updates, movement, reset, validation, and persistence.");
