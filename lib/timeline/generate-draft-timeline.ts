import { randomUUID } from "node:crypto";

import { calculateSceneTimings } from "@/lib/timeline/calculate-scene-timing";
import { defaultCaptionStyle, generateCaptions } from "@/lib/timeline/generate-captions";
import { rankClipsForScene } from "@/lib/timeline/match-clips-to-scenes";
import { draftTimelineSchema } from "@/lib/schemas/draft-timeline";
import type { TimelineClip } from "@/lib/schemas/draft-timeline";
import type { GeneratedNarration } from "@/lib/schemas/generated-narration";
import type { GeneratedScript } from "@/lib/schemas/generated-script";
import type { ProjectClip } from "@/lib/schemas/project-clip";

const round = (value: number) => Math.round(value * 1_000_000) / 1_000_000;

export function generateDraftTimeline(input: { projectId: string; script: GeneratedScript; narration: GeneratedNarration; clips: ProjectClip[] }) {
  if (!input.clips.length) throw new Error("At least one uploaded clip is required.");
  const sceneTimings = calculateSceneTimings(input.script.scenes, input.narration.durationSeconds); const segments: TimelineClip[] = []; const unusedClipIds = new Set(input.clips.map((clip) => clip.id)); const sourceCursors = new Map<string, number>();
  input.script.scenes.forEach((scene, sceneIndex) => {
    const timing = sceneTimings[sceneIndex]; const ranked = rankClipsForScene(scene, input.clips); let remaining = timing.durationSeconds; let timelineCursor = timing.startTimeSeconds; let candidateIndex = 0; let sceneOrder = 1;
    while (remaining > 0.000001) {
      const clip = ranked.find((candidate) => unusedClipIds.has(candidate.id)) ?? ranked[candidateIndex % ranked.length]; const knownDuration = clip.durationSeconds && clip.durationSeconds > 0 ? clip.durationSeconds : remaining; const priorCursor = sourceCursors.get(clip.id) ?? 0; const sourceStart = priorCursor >= knownDuration - 0.000001 ? 0 : priorCursor; const availableSourceDuration = Math.max(0.000001, knownDuration - sourceStart);
      const remainingTimelineDuration = input.narration.durationSeconds - timelineCursor;
      const firstUseShare = unusedClipIds.has(clip.id) ? remainingTimelineDuration / unusedClipIds.size : remaining;
      const segmentDuration = Math.min(remaining, availableSourceDuration, firstUseShare); const actualDuration = Math.max(0.000001, round(segmentDuration)); const sourceEnd = round(Math.min(knownDuration, sourceStart + actualDuration));
      segments.push({ id: `timeline-${sceneIndex + 1}-${sceneOrder}`, projectClipId: clip.id, sceneId: scene.id, order: sceneOrder, startTimeSeconds: round(timelineCursor), durationSeconds: actualDuration, sourceStartSeconds: round(sourceStart), sourceEndSeconds: sourceEnd, fit: "cover", positionX: 0, positionY: 0, scale: 1, muted: true, transition: "cut", transitionDurationSeconds: 0 });
      sourceCursors.set(clip.id, sourceEnd >= knownDuration - 0.000001 ? 0 : sourceEnd);
      unusedClipIds.delete(clip.id); remaining = round(remaining - actualDuration); timelineCursor = round(timelineCursor + actualDuration); candidateIndex += 1; sceneOrder += 1;
    }
  });
  const now = new Date().toISOString();
  return draftTimelineSchema.parse({ id: randomUUID(), projectId: input.projectId, narrationId: input.narration.id, scriptId: input.script.id, width: 1080, height: 1920, fps: 30, durationSeconds: input.narration.durationSeconds, sceneTimings, clips: segments, captions: generateCaptions(input.script.fullNarration, input.narration.durationSeconds, sceneTimings, defaultCaptionStyle.maximumWords), captionStyle: defaultCaptionStyle, clipAssignmentSnapshot: Object.fromEntries(input.clips.map((clip) => [clip.id, clip.assignedSceneId])), generatedAt: now, updatedAt: now, version: 1 });
}
