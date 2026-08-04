import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { access, mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createProject, parseStoredProject, withRenderJobs } from "@/lib/projects/project-state";
import { generatedNarrationSchema } from "@/lib/schemas/generated-narration";
import { generatedScriptSchema } from "@/lib/schemas/generated-script";
import { projectClipSchema } from "@/lib/schemas/project-clip";
import { renderJobSchema, renderJobSummarySchema, type RenderJobSummary } from "@/lib/schemas/render-job";
import { generateDraftTimeline } from "@/lib/timeline/generate-draft-timeline";
import { EXPORT_PRESETS } from "@/lib/render/export-presets";
import type { ExportPresetId } from "@/lib/schemas/project-management";

const projectId = "phase5bverify";
const clipFilename = "clip-11111111111111111111111111111111.mp4";
const narrationFilename = "narration-111111111111.wav";
const root = resolve(process.cwd(), "storage", "projects", projectId);
const narrationRoot = resolve(process.cwd(), "voice-service", "output", projectId);
const api = process.env.PHASE5B_BASE_URL ?? "http://127.0.0.1:3000";
const integrationPresetId = (process.env.PHASE5B_PRESET_ID ?? "standard") as ExportPresetId;
const now = () => new Date().toISOString();

function fixture(durationSeconds = 2) {
  const words = "Almost nobody knows this small moment changed the entire story forever";
  const script = generatedScriptSchema.parse({ id: "phase5b-script", title: "Phase 5B Render Check", fullNarration: words, wordCount: 11, estimatedDurationSeconds: durationSeconds, scenes: ["hook", "context", "escalation", "twist", "ending"].map((section, index) => ({ id: `scene-${index + 1}`, order: index + 1, section, narration: words.split(" ").slice(index * 2, index * 2 + 2).join(" "), estimatedDurationSeconds: 1, visualKeywords: ["purple"], ...(index === 4 ? { onScreenText: "What do you think?" } : {}) })), endingQuestion: "What do you think changed everything?", source: "mock", generatedAt: now() });
  const narration = generatedNarrationSchema.parse({ id: randomUUID(), projectId, filename: narrationFilename, audioUrl: `/api/voice/audio/${projectId}/${narrationFilename}`, voiceId: "af_heart", voiceName: "Heart", speed: 1, durationSeconds, sampleRate: 24000, scriptId: script.id, scriptWordCount: script.wordCount, scriptSnapshot: script.fullNarration, generatedAt: now(), provider: "kokoro" });
  const clip = projectClipSchema.parse({ id: "11111111-1111-4111-8111-111111111111", projectId, originalFilename: "phase5b-fixture.mp4", filename: clipFilename, displayName: "Purple fixture", mimeType: "video/mp4", extension: "mp4", fileSizeBytes: 1, durationSeconds: Math.max(3, durationSeconds), width: 1080, height: 1920, aspectRatio: 0.5625, frameRate: 30, hasAudio: false, order: 1, notes: "purple", assignedSceneId: null, source: "upload", uploadedAt: now() });
  const timeline = generateDraftTimeline({ projectId, script, narration, clips: [clip] });
  timeline.captionStyle = { ...timeline.captionStyle, preset: "high-contrast", enabled: true, fontSize: 72, backgroundVisible: true, highlightMode: "current-word" };
  timeline.clips = timeline.clips.map((segment, index) => ({ ...segment, fit: index % 2 ? "contain" : "cover", scale: 1.05, positionX: 2, positionY: -1, muted: true }));
  return { script, narration, clip, timeline };
}

function schemaAndMigrationChecks() {
  const { script, narration, clip, timeline } = fixture(); const timestamp = now();
  const job = renderJobSchema.parse({ id: randomUUID(), projectId, timelineId: timeline.id, timelineUpdatedAt: timeline.updatedAt, narrationId: narration.id, status: "completed", progress: 1, stageMessage: "Render completed.", filename: "phase-5b-20260720-120000.mp4", outputUrl: `/api/render/download/${randomUUID()}`, outputPathKey: "renders/phase-5b-20260720-120000.mp4", durationSeconds: timeline.durationSeconds, width: 1080, height: 1920, fps: 30, codec: "h264", fileSizeBytes: 1024, startedAt: timestamp, updatedAt: timestamp, completedAt: timestamp, cancelledAt: null, errorCode: null, errorMessage: null, snapshot: { timeline, timelineVersion: timeline.version, timelineUpdatedAt: timeline.updatedAt, scriptId: script.id, scriptNarrationSnapshot: script.fullNarration, narration, projectClips: [clip], referencedClipIds: [clip.id], renderSettings: { codec: "h264", audioCodec: "aac", pixelFormat: "yuv420p", crf: 20, audioSampleRate: 48000 } } });
  assert.equal(job.snapshot.timeline.captionStyle.fontSize, 72); assert.equal(job.snapshot.timeline.clips[0].muted, true);
  let project = createProject(projectId, "Verify rendering"); project = { ...project, script, narration, clips: [clip], draftTimeline: timeline, draftTimelineSavedAt: timeline.updatedAt, status: "timeline-saved", currentStep: 7 };
  project = withRenderJobs(project, [renderJobSummarySchema.parse(job)]); assert.equal(project.status, "render-completed"); assert.equal(project.currentStep, 8);
  const changedTimeline = { ...timeline, updatedAt: now(), version: timeline.version + 1 }; const changed = withRenderJobs({ ...project, draftTimeline: changedTimeline, draftTimelineSavedAt: changedTimeline.updatedAt }, [renderJobSummarySchema.parse(job)]); assert.notEqual(changed.status, "render-completed"); assert.equal(changed.renderJobs.length, 1, "older renders must remain in history");
  const legacy = parseStoredProject({ id: "legacy5b", originalPrompt: "Legacy", createdAt: timestamp, updatedAt: timestamp }, "legacy5b"); assert.ok(legacy); assert.deepEqual(legacy.renderJobs, []); assert.equal(legacy.lastCompletedRenderId, null); assert.equal(legacy.rendersUpdatedAt, null);
  assert.equal(renderJobSummarySchema.safeParse({ ...job, snapshot: undefined, filename: "../../bad.mp4" }).success, false);
}

async function jsonFetch(path: string, init?: RequestInit) { const response = await fetch(`${api}${path}`, init); const body = await response.json().catch(() => null); if (!response.ok) throw new Error((body as { error?: { message?: string } } | null)?.error?.message ?? `Request failed: ${response.status}`); return body as Record<string, unknown>; }

async function waitForJob(id: string, accepted: string[], timeout = 300_000): Promise<RenderJobSummary> { const started = Date.now(); while (Date.now() - started < timeout) { const body = await jsonFetch(`/api/render/status/${id}`); const job = renderJobSummarySchema.parse(body.job); if (accepted.includes(job.status)) return job; if (["failed", "cancelled"].includes(job.status)) throw new Error(`Render ended as ${job.status}: ${job.errorMessage ?? job.stageMessage}`); await new Promise((resolvePromise) => setTimeout(resolvePromise, 750)); } throw new Error("Timed out waiting for the render."); }

async function integrationChecks() {
  const first = fixture(2); await mkdir(resolve(root, "clips"), { recursive: true }); await mkdir(narrationRoot, { recursive: true });
  execFileSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=0x6d28d9:s=1080x1920:r=30:d=12", "-c:v", "libx264", "-pix_fmt", "yuv420p", resolve(root, "clips", clipFilename)], { stdio: "ignore" });
  const clipInfo = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=size", "-of", "default=nw=1:nk=1", resolve(root, "clips", clipFilename)], { encoding: "utf8" }); first.clip.fileSizeBytes = Number(clipInfo.trim()); first.clip.durationSeconds = 12;
  await writeFile(resolve(root, "clips", "index.json"), JSON.stringify([first.clip], null, 2));
  execFileSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=24000:duration=2", "-c:a", "pcm_s16le", resolve(narrationRoot, narrationFilename)], { stdio: "ignore" });
  const timeline = generateDraftTimeline({ projectId, script: first.script, narration: first.narration, clips: [first.clip] }); timeline.captionStyle = first.timeline.captionStyle; timeline.clips = timeline.clips.map((segment) => ({ ...segment, scale: 1.05, positionX: 2, positionY: -1, muted: true }));
  const start = await jsonFetch("/api/render/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId, projectName: first.script.title, presetId: integrationPresetId, timeline, timelineSavedAt: timeline.updatedAt, script: first.script, narration: first.narration }) }); const startedJob = renderJobSummarySchema.parse(start.job);
  const duplicate = await fetch(`${api}/api/render/start`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId, projectName: first.script.title, presetId: integrationPresetId, timeline, timelineSavedAt: timeline.updatedAt, script: first.script, narration: first.narration }) }); assert.equal(duplicate.status, 409, "duplicate active render must be rejected");
  const completed = await waitForJob(startedJob.id, ["completed"]); assert.ok(completed.filename); assert.ok(completed.fileSizeBytes && completed.fileSizeBytes > 0);
  const range = await fetch(`${api}/api/render/download/${completed.id}?inline=1`, { headers: { range: "bytes=0-1023" } }); assert.equal(range.status, 206); assert.equal(range.headers.get("content-type"), "video/mp4");
  const output = resolve(root, "renders", completed.filename!); const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate", "-of", "json", output], { encoding: "utf8" })) as { streams: Array<Record<string, unknown>>; format: { duration: string } }; const video = probe.streams.find((stream) => stream.codec_type === "video"); const audio = probe.streams.find((stream) => stream.codec_type === "audio"); const preset = EXPORT_PRESETS[integrationPresetId]; assert.deepEqual([video?.codec_name, video?.width, video?.height, video?.r_frame_rate], ["h264", preset.width, preset.height, `${preset.fps}/1`]); assert.equal(completed.presetId, preset.id); assert.equal(completed.qualityMode, preset.qualityMode); assert.equal(audio?.codec_name, "aac"); assert.ok(Math.abs(Number(probe.format.duration) - 2) < 0.5);
  const history = await jsonFetch(`/api/render/history/${projectId}`); assert.ok(renderJobSummarySchema.array().parse(history.jobs).some((job) => job.id === completed.id));
  await jsonFetch(`/api/render/${completed.id}`, { method: "DELETE" }); const after = await jsonFetch(`/api/render/history/${projectId}`); assert.ok(!renderJobSummarySchema.array().parse(after.jobs).some((job) => job.id === completed.id));
  const longer = fixture(8); longer.clip.fileSizeBytes = first.clip.fileSizeBytes; longer.clip.durationSeconds = 12; await writeFile(resolve(root, "clips", "index.json"), JSON.stringify([longer.clip], null, 2)); execFileSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "sine=frequency=330:sample_rate=24000:duration=8", "-c:a", "pcm_s16le", resolve(narrationRoot, narrationFilename)], { stdio: "ignore" }); const cancelTimeline = generateDraftTimeline({ projectId, script: longer.script, narration: longer.narration, clips: [longer.clip] });
  const cancelStart = await jsonFetch("/api/render/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId, projectName: "Cancellation check", timeline: cancelTimeline, timelineSavedAt: cancelTimeline.updatedAt, script: longer.script, narration: longer.narration }) }); const cancelling = renderJobSummarySchema.parse(cancelStart.job); await jsonFetch("/api/render/cancel", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ renderId: cancelling.id }) }); let cancelled: RenderJobSummary | null = null; for (let attempt = 0; attempt < 80; attempt++) { const status = renderJobSummarySchema.parse((await jsonFetch(`/api/render/status/${cancelling.id}`)).job); if (status.status === "cancelled") { cancelled = status; break; } await new Promise((resolvePromise) => setTimeout(resolvePromise, 250)); } assert.ok(cancelled, "real render cancellation should finish"); if (cancelled.filename) await assert.rejects(access(resolve(root, "renders", cancelled.filename)), "cancelled output must be removed"); await jsonFetch(`/api/render/${cancelling.id}`, { method: "DELETE" });
  await rm(root, { recursive: true, force: true }); await rm(narrationRoot, { recursive: true, force: true });
}

async function verify() { schemaAndMigrationChecks(); if (process.env.PHASE5B_INTEGRATION === "1") await integrationChecks(); console.log(`Phase 5B verification passed: schemas, snapshots, migration, progress, old-render retention${process.env.PHASE5B_INTEGRATION === "1" ? ", real MP4 rendering, duplicate prevention, Range download, ffprobe, real cancellation, history, and cleanup" : ""}.`); }
void verify();
