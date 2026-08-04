import "server-only";
import { randomUUID } from "node:crypto";
import { readConnection } from "@/lib/youtube/youtube-token-store";
import { findUploadJob, readUploadHistory, recoverAllInterruptedUploads, removeUploadHistoryEntry, saveUploadJob } from "@/lib/youtube/youtube-upload-history";
import { validateUploadStart } from "@/lib/youtube/youtube-upload-validation";
import { runYoutubeUpload } from "@/lib/youtube/youtube-upload-worker";
import { YouTubeError } from "@/lib/youtube/youtube-errors";
import type { YouTubeUploadJob } from "@/lib/schemas/youtube";

const activeStatuses = ["queued", "authenticating", "uploading", "processing"];
class YoutubeUploadManager {
  private controllers = new Map<string, AbortController>(); private initialized = false;
  async initialize() { if (!this.initialized) { this.initialized = true; await recoverAllInterruptedUploads(); } }
  async start(input: unknown) {
    await this.initialize(); const { request, render, path, fileSizeBytes } = await validateUploadStart(input); const connection = await readConnection(); if (!connection) throw new YouTubeError("Connect a YouTube channel before publishing.", "NOT_CONNECTED", 401);
    const existing = (await readUploadHistory(request.projectId)).find((job) => job.renderId === request.renderId && activeStatuses.includes(job.status)); if (existing) throw new YouTubeError("This render already has an active YouTube upload.", "DUPLICATE_UPLOAD", 409);
    const now = new Date().toISOString(); const job: YouTubeUploadJob = { id: randomUUID(), projectId: request.projectId, renderId: request.renderId, status: "queued", progress: null, uploadedBytes: 0, totalBytes: fileSizeBytes, videoId: null, youtubeUrl: null, title: request.metadata.title, privacyStatus: request.metadata.privacyStatus, madeForKids: request.metadata.madeForKids, startedAt: now, updatedAt: now, completedAt: null, cancelledAt: null, errorCode: null, errorMessage: null, retryable: false, thumbnailStatus: request.useProjectThumbnail ? "pending" : "not-requested", thumbnailError: null, snapshot: { metadata: request.metadata, renderFilename: render.filename!, renderFileSizeBytes: fileSizeBytes, renderDurationSeconds: render.durationSeconds, renderWidth: render.width, renderHeight: render.height, renderTimelineId: render.timelineId, channelId: connection.channel.id, channelName: connection.channel.name, useProjectThumbnail: request.useProjectThumbnail, createdAt: now } };
    await saveUploadJob(job); this.launch(job, path); return job;
  }
  private launch(job: YouTubeUploadJob, path: string) { const controller = new AbortController(); this.controllers.set(job.id, controller); void runYoutubeUpload(job, path, controller.signal, async (patch) => { const current = await findUploadJob(job.id); if (!current || ["cancelled", "failed", "completed"].includes(current.status)) return; await saveUploadJob({ ...current, ...patch, updatedAt: new Date().toISOString() }); }).catch(async (error) => { const current = await findUploadJob(job.id); if (!current || current.status === "cancelled") return; const cancelled = controller.signal.aborted; await saveUploadJob({ ...current, status: cancelled ? "cancelled" : "failed", progress: cancelled ? null : current.progress, updatedAt: new Date().toISOString(), cancelledAt: cancelled ? new Date().toISOString() : null, errorCode: cancelled ? "CANCELLED" : error instanceof YouTubeError ? error.code : "UPLOAD_FAILED", errorMessage: cancelled ? null : error instanceof YouTubeError ? error.message : "The YouTube upload failed.", retryable: !cancelled && (!(error instanceof YouTubeError) || error.retryable) }); }).finally(() => this.controllers.delete(job.id)); }
  async status(id: string) { await this.initialize(); const job = await findUploadJob(id); if (!job) throw new YouTubeError("Upload job not found.", "UPLOAD_NOT_FOUND", 404); return job; }
  async cancel(id: string) { const job = await this.status(id); if (!activeStatuses.includes(job.status)) return job; this.controllers.get(id)?.abort(); const updated = { ...job, status: "cancelled" as const, progress: null, updatedAt: new Date().toISOString(), cancelledAt: new Date().toISOString(), errorCode: "CANCELLED", errorMessage: null, retryable: false }; await saveUploadJob(updated); return updated; }
  async retry(id: string) { const old = await this.status(id); if (!old.retryable || old.videoId) throw new YouTubeError("This upload cannot be safely retried.", "RETRY_NOT_ALLOWED", 409); return this.start({ projectId: old.projectId, renderId: old.renderId, metadata: old.snapshot.metadata, useProjectThumbnail: old.snapshot.useProjectThumbnail }); }
  async remove(id: string) { const job = await this.status(id); await removeUploadHistoryEntry(job); return { removed: true }; }
}
const globalYoutube = globalThis as typeof globalThis & { __youtubeUploadManager?: YoutubeUploadManager };
export const youtubeUploadManager = globalYoutube.__youtubeUploadManager ??= new YoutubeUploadManager();
