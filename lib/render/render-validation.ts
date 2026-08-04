import "server-only";
import { execFile } from "node:child_process";
import { stat, unlink } from "node:fs/promises";
import { promisify } from "node:util";
import { z } from "zod";
import { readClipIndex } from "@/lib/media/clip-storage";
import { clipFilePath } from "@/lib/media/media-paths";
import { narrationFilePath } from "@/lib/render/render-paths";
import { RenderError } from "@/lib/render/render-errors";
import { draftTimelineSchema } from "@/lib/schemas/draft-timeline";
import { generatedNarrationSchema } from "@/lib/schemas/generated-narration";
import { generatedScriptSchema } from "@/lib/schemas/generated-script";
import { renderSnapshotSchema } from "@/lib/schemas/render-job";
import type { RenderSnapshot } from "@/lib/schemas/render-job";
import { exportPresetIds } from "@/lib/schemas/project-management";
import { getExportPreset, presetCrf } from "@/lib/render/export-presets";

const execFileAsync = promisify(execFile);
export const startRenderRequestSchema = z.object({ projectId: z.string().regex(/^[A-Za-z0-9_-]+$/), projectName: z.string().trim().min(1).max(100), presetId: z.enum(exportPresetIds).default("standard"), timeline: draftTimelineSchema, timelineSavedAt: z.string().datetime(), script: generatedScriptSchema, narration: generatedNarrationSchema });
export type StartRenderRequest = z.infer<typeof startRenderRequestSchema>;

export async function validateRenderInput(input: StartRenderRequest): Promise<RenderSnapshot> {
  if (input.timelineSavedAt !== input.timeline.updatedAt) throw new RenderError("Save the current timeline before rendering.", "NOT_READY");
  if (input.timeline.projectId !== input.projectId || input.timeline.scriptId !== input.script.id || input.timeline.narrationId !== input.narration.id) throw new RenderError("The saved timeline does not match this project, script, or narration.", "NOT_READY");
  if (input.narration.scriptId !== input.script.id || input.narration.scriptSnapshot !== input.script.fullNarration) throw new RenderError("Regenerate narration from the current saved script before rendering.", "NOT_READY");
  const index = await readClipIndex(input.projectId); const referenced = [...new Set(input.timeline.clips.map((clip) => clip.projectClipId))]; const clips = referenced.map((id) => index.find((clip) => clip.id === id));
  if (index.some((clip) => !referenced.includes(clip.id))) throw new RenderError("Regenerate the timeline so every uploaded clip is included.", "NOT_READY");
  if (clips.some((clip) => !clip)) throw new RenderError("A timeline clip is missing from the project media index.", "MISSING_MEDIA");
  const typedClips = clips.filter((clip) => clip !== undefined);
  for (const clip of typedClips) await stat(clipFilePath(input.projectId, clip.filename)).catch(() => { throw new RenderError(`A required clip is missing: ${clip.displayName}.`, "MISSING_MEDIA"); });
  for (const segment of input.timeline.clips) { const source = typedClips.find((clip) => clip.id === segment.projectClipId)!; if (source.durationSeconds !== null && segment.sourceEndSeconds > source.durationSeconds + 0.05) throw new RenderError(`A source trim exceeds the duration of ${source.displayName}.`, "INVALID_REQUEST"); }
  if (typedClips.some((clip) => input.timeline.clipAssignmentSnapshot[clip.id] !== clip.assignedSceneId)) throw new RenderError("A referenced clip assignment changed after this timeline was generated.", "NOT_READY");
  await stat(narrationFilePath(input.projectId, input.narration.filename)).catch(() => { throw new RenderError("The narration WAV file is missing.", "MISSING_MEDIA"); });
  const preset = getExportPreset(input.presetId); return renderSnapshotSchema.parse({ timeline: input.timeline, timelineVersion: input.timeline.version, timelineUpdatedAt: input.timeline.updatedAt, scriptId: input.script.id, scriptNarrationSnapshot: input.script.fullNarration, narration: input.narration, projectClips: typedClips, referencedClipIds: referenced, renderSettings: { presetId: preset.id, width: preset.width, height: preset.height, fps: preset.fps, qualityMode: preset.qualityMode, codec: "h264", audioCodec: "aac", pixelFormat: "yuv420p", crf: presetCrf[preset.qualityMode], audioSampleRate: 48000 } });
}

export async function validateRenderedMp4(path: string, expectedDuration: number, expected = { width: 1080, height: 1920, fps: 30 }) {
  try {
    const info = await stat(path); if (!info.isFile() || info.size <= 0 || !path.endsWith(".mp4")) throw new Error("empty");
    const { stdout } = await execFileAsync("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type,codec_name,width,height,r_frame_rate", "-of", "json", path], { timeout: 30_000 });
    const data = JSON.parse(stdout) as { format?: { duration?: string }; streams?: Array<{ codec_type?: string; codec_name?: string; width?: number; height?: number; r_frame_rate?: string }> }; const video = data.streams?.find((stream) => stream.codec_type === "video"); const audio = data.streams?.find((stream) => stream.codec_type === "audio"); const duration = Number(data.format?.duration);
    if (!video || video.codec_name !== "h264" || video.width !== expected.width || video.height !== expected.height || video.r_frame_rate !== `${expected.fps}/1` || !audio || audio.codec_name !== "aac" || !Number.isFinite(duration) || Math.abs(duration - expectedDuration) > Math.max(0.5, expectedDuration * 0.05)) throw new Error("invalid");
    return { fileSizeBytes: info.size, durationSeconds: duration };
  } catch { await unlink(path).catch(() => undefined); throw new RenderError("The rendered MP4 failed media validation.", "VALIDATION_FAILED"); }
}
