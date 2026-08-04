import "server-only";
import { randomUUID } from "node:crypto";
import { cp, mkdir, rename, rm, writeFile } from "node:fs/promises";
import { parseStoredProject } from "@/lib/projects/project-state";
import { projectDirectory, projectVoiceDirectory } from "@/lib/projects/project-paths";
import { ProjectError } from "@/lib/projects/project-errors";
import { projectNameSchema } from "@/lib/schemas/project-management";
import type { ViralStoryProject } from "@/types/project";

export function renameProject(project: ViralStoryProject, name: string) { return { ...project, name: projectNameSchema.parse(name), updatedAt: new Date().toISOString() }; }
export async function duplicateProject(input: ViralStoryProject, mode: "structure" | "full") {
  const id = randomUUID(); const now = new Date().toISOString(); const name = projectNameSchema.parse(`${input.name} Copy`.slice(0, 100));
  const clipIdMap = new Map(input.clips.map((clip) => [clip.id, randomUUID()])); const narrationId = input.narration ? randomUUID() : null;
  const clips = mode === "full" ? input.clips.map((clip) => ({ ...clip, id: clipIdMap.get(clip.id)!, projectId: id, uploadedAt: now })) : [];
  const narration = mode === "full" && input.narration ? { ...input.narration, id: narrationId!, projectId: id, audioUrl: `/api/voice/audio/${id}/${input.narration.filename}`, generatedAt: now } : null;
  const timeline = input.draftTimeline ? { ...input.draftTimeline, id: randomUUID(), projectId: id, narrationId: narrationId ?? input.draftTimeline.narrationId, clips: input.draftTimeline.clips.map((segment) => ({ ...segment, id: randomUUID(), projectClipId: clipIdMap.get(segment.projectClipId) ?? segment.projectClipId })), clipAssignmentSnapshot: Object.fromEntries(Object.entries(input.draftTimeline.clipAssignmentSnapshot).map(([clipId, scene]) => [clipIdMap.get(clipId) ?? clipId, scene])), generatedAt: now, updatedAt: now, version: 1 } : null;
  const thumbnail = mode === "full" && input.thumbnail ? { ...input.thumbnail, id: randomUUID(), projectId: id, timelineId: timeline?.id ?? null, timelineUpdatedAt: timeline?.updatedAt ?? null, generatedAt: now } : null;
  const candidate = parseStoredProject({ ...input, id, name, clips, narration, narrationGeneratedAt: narration?.generatedAt ?? null, draftTimeline: timeline, draftTimelineSavedAt: mode === "full" && timeline ? now : null, renderJobs: [], lastCompletedRenderId: null, rendersUpdatedAt: null, thumbnail, thumbnailGeneratedAt: thumbnail?.generatedAt ?? null, status: mode === "full" && timeline ? "timeline-saved" : input.script ? "script-saved" : input.selectedStory ? "story-selected" : input.selectedPerson ? "person-selected" : "created", currentStep: mode === "full" && timeline ? 7 : input.script ? 4 : input.selectedStory ? 3 : input.selectedPerson ? 2 : 1, createdAt: now, updatedAt: now }, id);
  if (!candidate) throw new ProjectError("The duplicate project state is invalid.", "INVALID");
  if (mode === "full") { try { await cp(projectDirectory(input.id), projectDirectory(id), { recursive: true, errorOnExist: true, force: false }).catch((error) => { if (error instanceof Error && "code" in error && error.code === "ENOENT") return; throw error; }); await rm(`${projectDirectory(id)}/renders`, { recursive: true, force: true }); await cp(projectVoiceDirectory(input.id), projectVoiceDirectory(id), { recursive: true, errorOnExist: true, force: false }).catch((error) => { if (error instanceof Error && "code" in error && error.code === "ENOENT") return; throw error; }); if (clips.length) { await mkdir(`${projectDirectory(id)}/clips`, { recursive: true }); await writeFile(`${projectDirectory(id)}/clips/index.json`, JSON.stringify(clips, null, 2)); } } catch { await rm(projectDirectory(id), { recursive: true, force: true }); await rm(projectVoiceDirectory(id), { recursive: true, force: true }); throw new ProjectError("The full project copy failed and was rolled back.", "STORAGE"); } }
  if (mode === "full" && thumbnail) await writeJsonAtomic(`${projectDirectory(id)}/thumbnails/index.json`, thumbnail).catch(async () => { await rm(projectDirectory(id), { recursive: true, force: true }); await rm(projectVoiceDirectory(id), { recursive: true, force: true }); throw new ProjectError("The full project thumbnail copy failed and was rolled back.", "STORAGE"); });
  return candidate;
}

export async function deleteProjectFiles(projectId: string) { const failures: string[] = []; for (const [label, path] of [["project media", projectDirectory(projectId)], ["narration", projectVoiceDirectory(projectId)]] as const) await rm(path, { recursive: true, force: true }).catch(() => failures.push(label)); if (failures.length) throw new ProjectError(`Could not remove: ${failures.join(", ")}.`, "STORAGE"); return { deleted: true }; }

export async function writeJsonAtomic(path: string, value: unknown) { await mkdir(resolveParent(path), { recursive: true }); const temporary = `${path}.${randomUUID()}.tmp`; await writeFile(temporary, JSON.stringify(value, null, 2), { flag: "wx" }); await rename(temporary, path); }
function resolveParent(path: string) { return path.slice(0, path.lastIndexOf("/")); }
