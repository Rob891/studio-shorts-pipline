import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { basename, extname } from "node:path";

import { inspectBrowserCodecs, inspectClip, isFfprobeAvailable } from "@/lib/media/ffprobe";
import { MAX_CLIPS_PER_PROJECT, MAX_FILE_SIZE_BYTES, validateUploadedFile } from "@/lib/media/clip-validation";
import { MediaError } from "@/lib/media/media-errors";
import { clipFilePath, clipIndexPath, projectClipsDirectory } from "@/lib/media/media-paths";
import { projectClipSchema } from "@/lib/schemas/project-clip";
import type { ClipUploadResult, ClipWithFileStatus, ProjectClip } from "@/lib/schemas/project-clip";

const indexSchema = projectClipSchema.array().max(MAX_CLIPS_PER_PROJECT);

export async function readClipIndex(projectId: string): Promise<ProjectClip[]> {
  try {
    const raw = await readFile(clipIndexPath(projectId), "utf8");
    const parsed = indexSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) throw new MediaError("The project clip index is corrupt and could not be loaded.", "STORAGE");
    return normalize([...parsed.data].sort((a, b) => a.order - b.order));
  } catch (error) {
    if (error instanceof MediaError) throw error;
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return [];
    throw new MediaError("The project clip index could not be loaded.", "STORAGE");
  }
}

async function writeClipIndex(projectId: string, clips: ProjectClip[]) {
  const directory = projectClipsDirectory(projectId);
  await mkdir(directory, { recursive: true });
  const target = clipIndexPath(projectId);
  const temporary = `${target}.${randomUUID()}.tmp`;
  try { await writeFile(temporary, JSON.stringify(normalize(clips), null, 2), { encoding: "utf8", flag: "wx" }); await rename(temporary, target); }
  catch { await unlink(temporary).catch(() => undefined); throw new MediaError("Clip metadata could not be saved.", "STORAGE"); }
}

function normalize(clips: ProjectClip[]) { return clips.map((clip, index) => ({ ...clip, order: index + 1 })); }
function displayName(filename: string) { return basename(filename, `.${filename.split(".").pop()}`).slice(0, 100).trim() || "Untitled clip"; }

export async function listClips(projectId: string): Promise<{ clips: ClipWithFileStatus[]; ffprobeAvailable: boolean }> {
  const clips = await readClipIndex(projectId);
  const withStatus = await Promise.all(clips.map(async (clip) => ({ ...clip, fileExists: await stat(clipFilePath(projectId, clip.filename)).then((value) => value.isFile()).catch(() => false) })));
  return { clips: withStatus, ffprobeAvailable: await isFfprobeAvailable() };
}

export async function saveUploadedFiles(projectId: string, files: File[], notes: string, assignedSceneId: string | null): Promise<{ results: ClipUploadResult[]; ffprobeAvailable: boolean }> {
  const clips = await readClipIndex(projectId);
  const results: ClipUploadResult[] = [];
  let probeAvailable = await isFfprobeAvailable();
  await mkdir(projectClipsDirectory(projectId), { recursive: true });
  for (const file of files) {
    if (clips.length >= MAX_CLIPS_PER_PROJECT) { results.push({ originalFilename: file.name, success: false, error: "This project already has the maximum of 50 clips." }); continue; }
    let savedPath: string | null = null;
    try {
      const { extension, mimeType } = validateUploadedFile(file);
      const filename = `clip-${randomUUID().replaceAll("-", "")}.${extension}`;
      savedPath = clipFilePath(projectId, filename);
      await writeFile(savedPath, Buffer.from(await file.arrayBuffer()), { flag: "wx" });
      const inspection = await inspectClip(savedPath);
      probeAvailable = probeAvailable && inspection.available;
      const clip = projectClipSchema.parse({ id: randomUUID(), projectId, originalFilename: file.name.slice(0, 255), filename, displayName: displayName(file.name), mimeType, extension, fileSizeBytes: file.size, ...inspection.metadata, order: clips.length + 1, notes, assignedSceneId, source: "upload", uploadedAt: new Date().toISOString() });
      clips.push(clip);
      await writeClipIndex(projectId, clips);
      results.push({ originalFilename: file.name, success: true, clip });
    } catch (error) {
      if (savedPath) await unlink(savedPath).catch(() => undefined);
      if (savedPath) clips.splice(0, clips.length, ...clips.filter((clip) => clipFilePath(projectId, clip.filename) !== savedPath));
      results.push({ originalFilename: file.name, success: false, error: error instanceof Error ? error.message : "This clip could not be uploaded." });
    }
  }
  return { results, ffprobeAvailable: probeAvailable };
}

export async function saveDownloadedYouTubeFile(projectId: string, downloadedPath: string, source: { videoId: string; title: string; channel: string; youtubeUrl: string; license: "creativeCommon" | "youtube" }) {
  const clips = await readClipIndex(projectId);
  if (clips.length >= MAX_CLIPS_PER_PROJECT) throw new MediaError("This project already has the maximum of 50 clips.", "INVALID_REQUEST");
  const file = await stat(downloadedPath);
  if (!file.isFile() || file.size === 0) throw new MediaError("The downloaded video is empty.", "INVALID_REQUEST");
  if (file.size > MAX_FILE_SIZE_BYTES) throw new MediaError("The downloaded video exceeds the 250 MB limit.", "INVALID_REQUEST");
  const extension = extname(downloadedPath).slice(1).toLowerCase();
  if (extension !== "mp4" && extension !== "webm") throw new MediaError("YouTube produced an unsupported video format.", "INVALID_REQUEST");
  const mimeType = extension === "mp4" ? "video/mp4" : "video/webm";
  await mkdir(projectClipsDirectory(projectId), { recursive: true });
  const filename = `clip-${randomUUID().replaceAll("-", "")}.${extension}`;
  const savedPath = clipFilePath(projectId, filename);
  try {
    await rename(downloadedPath, savedPath);
    const inspection = await inspectClip(savedPath);
    const codecs = await inspectBrowserCodecs(savedPath);
    if (codecs.video !== "h264" || codecs.audio.some((codec) => codec !== "aac")) throw new MediaError("The downloaded video is not browser-compatible H.264/AAC media.", "INVALID_REQUEST");
    const clip = projectClipSchema.parse({ id: randomUUID(), projectId, originalFilename: `${source.videoId}.${extension}`, filename, displayName: source.title.slice(0, 100), mimeType, extension, fileSizeBytes: file.size, ...inspection.metadata, order: clips.length + 1, notes: `Source: ${source.channel}\n${source.youtubeUrl}`, assignedSceneId: null, source: "youtube", sourceUrl: source.youtubeUrl, sourceTitle: source.title, sourceCreator: source.channel, sourceLicense: source.license, uploadedAt: new Date().toISOString() });
    clips.push(clip); await writeClipIndex(projectId, clips);
    return { clip, ffprobeAvailable: inspection.available };
  } catch (error) { await unlink(savedPath).catch(() => undefined); throw error; }
}

export async function updateClip(projectId: string, clipId: string, updates: Partial<Pick<ProjectClip, "displayName" | "notes" | "assignedSceneId">>) {
  const clips = await readClipIndex(projectId); const index = clips.findIndex((clip) => clip.id === clipId);
  if (index < 0) throw new MediaError("The clip was not found.", "NOT_FOUND");
  clips[index] = projectClipSchema.parse({ ...clips[index], ...updates }); await writeClipIndex(projectId, clips); return clips[index];
}

export async function reorderClips(projectId: string, clipIds: string[]) {
  const clips = await readClipIndex(projectId);
  if (clipIds.length !== clips.length || new Set(clipIds).size !== clips.length || clipIds.some((id) => !clips.some((clip) => clip.id === id))) throw new MediaError("The clip order does not match the project library.", "INVALID_REQUEST");
  const ordered = clipIds.map((id) => clips.find((clip) => clip.id === id)!); await writeClipIndex(projectId, ordered); return normalize(ordered);
}

export async function deleteClip(projectId: string, clipId: string) {
  const clips = await readClipIndex(projectId); const clip = clips.find((item) => item.id === clipId);
  if (!clip) throw new MediaError("The clip was not found.", "NOT_FOUND");
  const missing = await unlink(clipFilePath(projectId, clip.filename)).then(() => false).catch((error) => { if (error instanceof Error && "code" in error && error.code === "ENOENT") return true; throw new MediaError("The clip file could not be removed.", "STORAGE"); });
  const remaining = normalize(clips.filter((item) => item.id !== clipId)); await writeClipIndex(projectId, remaining); return { deleted: !missing, missing, clips: remaining };
}
