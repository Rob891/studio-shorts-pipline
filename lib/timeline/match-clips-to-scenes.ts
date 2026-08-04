import type { ProjectClip } from "@/lib/schemas/project-clip";
import type { ScriptScene } from "@/lib/schemas/generated-script";

function terms(clip: ProjectClip) { return `${clip.displayName} ${clip.notes}`.toLowerCase(); }
export function rankClipsForScene(scene: ScriptScene, clips: ProjectClip[]): ProjectClip[] {
  const keywords = scene.visualKeywords.map((keyword) => keyword.toLowerCase());
  return [...clips].sort((a, b) => {
    const score = (clip: ProjectClip) => clip.assignedSceneId === scene.id ? 300 : keywords.some((keyword) => terms(clip).includes(keyword)) ? 200 : clip.assignedSceneId === null ? 100 : 0;
    return score(b) - score(a) || a.order - b.order || a.id.localeCompare(b.id);
  });
}
