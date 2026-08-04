import type { ScriptScene } from "@/lib/schemas/generated-script";
import type { SceneTiming } from "@/lib/schemas/draft-timeline";

const precision = 1_000_000;
const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

export function calculateSceneTimings(scenes: ScriptScene[], durationSeconds: number): SceneTiming[] {
  if (!scenes.length || !Number.isFinite(durationSeconds) || durationSeconds <= 0) throw new Error("Valid scenes and narration duration are required.");
  const estimatesValid = scenes.every((scene) => Number.isFinite(scene.estimatedDurationSeconds) && scene.estimatedDurationSeconds > 0);
  const weights = estimatesValid ? scenes.map((scene) => scene.estimatedDurationSeconds) : scenes.map((scene) => Math.max(1, words(scene.narration)));
  const totalUnits = Math.round(durationSeconds * precision); const totalWeight = weights.reduce((sum, value) => sum + value, 0); let cursor = 0;
  return scenes.map((scene, index) => {
    const units = index === scenes.length - 1 ? totalUnits - cursor : Math.max(1, Math.round(totalUnits * weights[index] / totalWeight));
    const start = cursor / precision; cursor += units; const end = cursor / precision;
    return { sceneId: scene.id, order: index + 1, startTimeSeconds: start, durationSeconds: end - start, endTimeSeconds: end };
  });
}
