import type { ViralStoryProject } from "@/types/project";

export function timelineIssues(project: ViralStoryProject, timeline = project.draftTimeline): string[] {
  if (!timeline) return ["No draft timeline exists."];
  const issues: string[] = [];
  if (!project.script || timeline.scriptId !== project.script.id) issues.push("The saved script has changed.");
  if (!project.narration || timeline.narrationId !== project.narration.id) issues.push("The narration has changed.");
  if (project.script && project.narration && project.narration.scriptSnapshot !== project.script.fullNarration) issues.push("The saved script has changed since narration was generated.");
  const clipIds = new Set(project.clips.map((clip) => clip.id)); if (timeline.clips.some((clip) => !clipIds.has(clip.projectClipId))) issues.push("One or more timeline clips are missing from the media library.");
  const timelineClipIds = new Set(timeline.clips.map((clip) => clip.projectClipId)); if (project.clips.some((clip) => !timelineClipIds.has(clip.id))) issues.push("One or more uploaded clips are not included in the timeline.");
  if (project.clips.some((clip) => clipIds.has(clip.id) && timeline.clips.some((segment) => segment.projectClipId === clip.id) && timeline.clipAssignmentSnapshot[clip.id] !== clip.assignedSceneId)) issues.push("A relevant manual scene assignment has changed.");
  return issues;
}
export function isTimelineCurrent(project: ViralStoryProject) { return timelineIssues(project).length === 0; }
