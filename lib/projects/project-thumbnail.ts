import "server-only";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, unlink } from "node:fs/promises";
import { promisify } from "node:util";
import { ensureBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { getRemotionBundle } from "@/lib/render/render-worker";
import { thumbnailDirectory, thumbnailFilePath, thumbnailIndexPath } from "@/lib/projects/project-paths";
import { writeJsonAtomic } from "@/lib/projects/project-operations";
import { projectThumbnailSchema, type ProjectThumbnail } from "@/lib/schemas/project-management";
import type { ViralStoryProject } from "@/types/project";
const execFileAsync = promisify(execFile);
export async function readThumbnail(projectId: string): Promise<ProjectThumbnail | null> { try { return projectThumbnailSchema.parse(JSON.parse(await readFile(thumbnailIndexPath(projectId), "utf8"))); } catch { return null; } }
export async function generateThumbnail(project: ViralStoryProject, frame: number, mediaBaseUrl: string) { const cached = await readThumbnail(project.id); if (cached && cached.timelineId === (project.draftTimeline?.id ?? null) && cached.timelineUpdatedAt === (project.draftTimeline?.updatedAt ?? null) && cached.frame === (project.draftTimeline ? frame : null)) return cached; await mkdir(thumbnailDirectory(project.id), { recursive: true }); const filename = `thumbnail-${randomUUID().replaceAll("-", "").slice(0, 12)}.jpeg`; const output = thumbnailFilePath(project.id, filename); let source: ProjectThumbnail["source"] = "placeholder"; let actualFrame: number | null = null;
  if (project.draftTimeline && project.narration) { const max = Math.max(0, Math.ceil(project.draftTimeline.durationSeconds * project.draftTimeline.fps) - 1); actualFrame = Math.min(Math.max(0, frame), max); const serveUrl = await getRemotionBundle(); const inputProps = { timeline: project.draftTimeline, projectClips: project.clips, narrationUrl: project.narration.audioUrl, mediaBaseUrl }; await ensureBrowser({ chromeMode: "headless-shell", logLevel: "warn" }); const selected = await selectComposition({ serveUrl, id: "ViralStoryFinal", inputProps, chromeMode: "headless-shell", logLevel: "warn" }); await renderStill({ composition: { ...selected, width: 360, height: 640 }, serveUrl, inputProps, frame: actualFrame, output, imageFormat: "jpeg", jpegQuality: 80, chromeMode: "headless-shell", logLevel: "warn" }); source = "timeline";
  } else await execFileAsync("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=0x17171f:s=360x640", "-frames:v", "1", output], { timeout: 30_000 });
  const thumbnail = projectThumbnailSchema.parse({ id: randomUUID(), projectId: project.id, timelineId: project.draftTimeline?.id ?? null, timelineUpdatedAt: project.draftTimeline?.updatedAt ?? null, filename, width: 360, height: 640, format: "jpeg", frame: actualFrame, generatedAt: new Date().toISOString(), source }); await writeJsonAtomic(thumbnailIndexPath(project.id), thumbnail); for (const entry of await readdir(thumbnailDirectory(project.id)).catch(() => [])) if (entry !== filename && entry !== "index.json" && /^thumbnail-.*\.(jpeg|webp)$/.test(entry)) await unlink(thumbnailFilePath(project.id, entry)).catch(() => undefined); return thumbnail;
}
export async function deleteThumbnail(projectId: string) { const current = await readThumbnail(projectId); if (current) await unlink(thumbnailFilePath(projectId, current.filename)).catch(() => undefined); await unlink(thumbnailIndexPath(projectId)).catch(() => undefined); return { deleted: true }; }
export function isThumbnailCurrent(project: ViralStoryProject) { return Boolean(project.thumbnail && project.thumbnail.timelineId === (project.draftTimeline?.id ?? null) && project.thumbnail.timelineUpdatedAt === (project.draftTimeline?.updatedAt ?? null)); }
