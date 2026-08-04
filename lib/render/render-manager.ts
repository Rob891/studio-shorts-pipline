import "server-only";
import { randomUUID } from "node:crypto";
import { unlink } from "node:fs/promises";
import { makeCancelSignal } from "@remotion/renderer";
import { executeRender } from "@/lib/render/render-worker";
import { renderOutputPath } from "@/lib/render/render-paths";
import { RenderError } from "@/lib/render/render-errors";
import { findRenderJob, readRenderHistory, recoverInterruptedJobs, saveRenderJob, uniqueRenderFilename } from "@/lib/render/render-storage";
import { validateRenderInput } from "@/lib/render/render-validation";
import type { StartRenderRequest } from "@/lib/render/render-validation";
import { renderJobSchema } from "@/lib/schemas/render-job";
import type { RenderJob } from "@/lib/schemas/render-job";

const activeStatuses = ["queued", "preparing", "rendering", "encoding", "finalizing"];
type Active = { job: RenderJob; cancel: () => void; cancelled: boolean; lastPersisted: number };

class LocalRenderManager {
  private active = new Map<string, Active>(); private initialized: Promise<void> | null = null;
  private initialize() { return this.initialized ??= recoverInterruptedJobs(); }
  async start(input: StartRenderRequest, mediaBaseUrl: string) {
    await this.initialize(); if ([...this.active.values()].some((entry) => activeStatuses.includes(entry.job.status))) throw new RenderError("Another local render is already active. Wait for it to finish or cancel it.", "DUPLICATE");
    if ((await readRenderHistory(input.projectId)).some((job) => activeStatuses.includes(job.status))) throw new RenderError("A render is already active for this project.", "DUPLICATE");
    const snapshot = await validateRenderInput(input); const now = new Date().toISOString(); const id = randomUUID(); const filename = await uniqueRenderFilename(input.projectId, input.projectName); const signal = makeCancelSignal();
    const settings = snapshot.renderSettings; const job = renderJobSchema.parse({ id, projectId: input.projectId, timelineId: input.timeline.id, timelineUpdatedAt: input.timeline.updatedAt, narrationId: input.narration.id, status: "queued", progress: null, stageMessage: "Queued for local rendering…", filename, outputUrl: `/api/render/download/${id}`, outputPathKey: `renders/${filename}`, durationSeconds: input.timeline.durationSeconds, width: settings.width, height: settings.height, fps: settings.fps, qualityMode: settings.qualityMode, presetId: settings.presetId, codec: "h264", fileSizeBytes: null, startedAt: now, updatedAt: now, completedAt: null, cancelledAt: null, errorCode: null, errorMessage: null, snapshot });
    await saveRenderJob(job); const active = { job, cancel: signal.cancel, cancelled: false, lastPersisted: Date.now() }; this.active.set(id, active); void this.run(active, mediaBaseUrl, signal.cancelSignal); return job;
  }
  private async run(active: Active, mediaBaseUrl: string, cancelSignal: ReturnType<typeof makeCancelSignal>["cancelSignal"]) {
    const update = (status: RenderJob["status"], progress: number | null, stageMessage: string) => { const now = new Date().toISOString(); active.job = renderJobSchema.parse({ ...active.job, status, progress, stageMessage, updatedAt: now }); if (Date.now() - active.lastPersisted > 750) { active.lastPersisted = Date.now(); void saveRenderJob(active.job).catch(() => undefined); } };
    try { const result = await executeRender(active.job, mediaBaseUrl, cancelSignal, update); const now = new Date().toISOString(); active.job = renderJobSchema.parse({ ...active.job, status: "completed", progress: 1, stageMessage: "Render completed.", fileSizeBytes: result.fileSizeBytes, updatedAt: now, completedAt: now }); }
    catch (error) { const now = new Date().toISOString(); if (active.cancelled) active.job = renderJobSchema.parse({ ...active.job, status: "cancelled", progress: null, stageMessage: "Render cancelled.", outputUrl: null, updatedAt: now, cancelledAt: now, errorCode: null, errorMessage: null }); else active.job = renderJobSchema.parse({ ...active.job, status: "failed", progress: null, stageMessage: "Render failed.", outputUrl: null, updatedAt: now, errorCode: error instanceof RenderError ? error.code : "RENDER_FAILED", errorMessage: error instanceof Error ? error.message : "The local render failed." }); }
    finally { if (active.cancelled || active.job.status === "failed") { const filename = active.job.filename; if (filename) await unlink(renderOutputPath(active.job.projectId, filename)).catch(() => undefined); } await saveRenderJob(active.job); this.active.delete(active.job.id); }
  }
  async status(id: string) { await this.initialize(); return this.active.get(id)?.job ?? await findRenderJob(id); }
  async history(projectId: string) { await this.initialize(); const disk = await readRenderHistory(projectId); return disk.map((job) => this.active.get(job.id)?.job ?? job).sort((a, b) => b.startedAt.localeCompare(a.startedAt)); }
  async cancel(id: string) { await this.initialize(); const active = this.active.get(id); if (!active) { const job = await findRenderJob(id); if (!job) throw new RenderError("The render job was not found.", "NOT_FOUND"); return job; } if (active.cancelled && active.job.status === "cancelled") return active.job; active.cancelled = true; active.cancel(); active.job = renderJobSchema.parse({ ...active.job, stageMessage: "Cancelling render…", updatedAt: new Date().toISOString() }); await saveRenderJob(active.job);
    const deadline = Date.now() + 3_000; while (this.active.has(id) && Date.now() < deadline) await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
    if (this.active.has(id)) { const now = new Date().toISOString(); active.job = renderJobSchema.parse({ ...active.job, status: "cancelled", progress: null, stageMessage: "Render cancelled.", outputUrl: null, updatedAt: now, cancelledAt: now, errorCode: null, errorMessage: null }); if (active.job.filename) await unlink(renderOutputPath(active.job.projectId, active.job.filename)).catch(() => undefined); await saveRenderJob(active.job); this.active.delete(id); }
    return active.job;
  }
}

const globalManager = globalThis as typeof globalThis & { __viralStoryRenderManager?: LocalRenderManager };
export const renderManager = globalManager.__viralStoryRenderManager ??= new LocalRenderManager();
