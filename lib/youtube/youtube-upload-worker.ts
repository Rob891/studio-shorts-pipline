import "server-only";
import { createReadStream } from "node:fs";
import { Transform } from "node:stream";
import type { YouTubeUploadJob } from "@/lib/schemas/youtube";
import { youtubeFetch } from "@/lib/youtube/youtube-client";
import { YouTubeError } from "@/lib/youtube/youtube-errors";
import { uploadProjectThumbnail } from "@/lib/youtube/youtube-thumbnail";

type Update = (patch: Partial<YouTubeUploadJob>) => Promise<void>;
export async function runYoutubeUpload(job: YouTubeUploadJob, renderPath: string, signal: AbortSignal, update: Update) {
  await update({ status: "authenticating", progress: null, errorCode: null, errorMessage: null, retryable: false });
  const metadata = job.snapshot.metadata;
  const body = { snippet: { title: metadata.title, description: metadata.description, categoryId: metadata.categoryId, tags: metadata.tags }, status: { privacyStatus: metadata.privacyStatus, selfDeclaredMadeForKids: metadata.madeForKids, ...(metadata.publishAt ? { publishAt: metadata.publishAt } : {}) } };
  const init = await youtubeFetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", { method: "POST", headers: { "content-type": "application/json; charset=UTF-8", "x-upload-content-length": String(job.totalBytes), "x-upload-content-type": "video/mp4" }, body: JSON.stringify(body), signal }, 30_000);
  if (!init.ok) throw new YouTubeError("YouTube could not start the resumable upload.", "SESSION_START_FAILED", 502, true);
  const session = init.headers.get("location"); if (!session?.startsWith("https://")) throw new YouTubeError("YouTube did not return a valid resumable upload session.", "SESSION_INVALID", 502, true);
  let uploaded = 0; let lastSaved = 0; let lastTime = 0;
  const meter = new Transform({ transform(chunk, _encoding, callback) { uploaded += Buffer.byteLength(chunk); const now = Date.now(); if (uploaded === job.totalBytes || now - lastTime > 500) { lastTime = now; const current = uploaded; if (current > lastSaved) { lastSaved = current; void update({ status: "uploading", uploadedBytes: current, progress: Math.min(1, current / job.totalBytes) }); } } callback(null, chunk); } });
  await update({ status: "uploading", progress: 0, uploadedBytes: 0 });
  const upload = await youtubeFetch(session, { method: "PUT", headers: { "content-type": "video/mp4", "content-length": String(job.totalBytes) }, body: createReadStream(renderPath).pipe(meter) as unknown as BodyInit, signal, duplex: "half" } as RequestInit & { duplex: "half" }, 24 * 60 * 60_000);
  if (!upload.ok) throw new YouTubeError(upload.status === 404 ? "The resumable upload session expired. Retry the upload." : "The video upload was interrupted by YouTube.", upload.status === 404 ? "SESSION_EXPIRED" : "UPLOAD_FAILED", 502, true);
  const uploadedVideo = await upload.json().catch(() => ({})) as { id?: string }; if (!uploadedVideo.id) throw new YouTubeError("YouTube did not return a video ID for the uploaded file.", "VIDEO_ID_MISSING", 502, true);
  const videoId = uploadedVideo.id; await update({ status: "processing", progress: 1, uploadedBytes: job.totalBytes, videoId, youtubeUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}` });
  let thumbnailStatus: YouTubeUploadJob["thumbnailStatus"] = job.snapshot.useProjectThumbnail ? "pending" : "not-requested"; let thumbnailError: string | null = null;
  if (job.snapshot.useProjectThumbnail) { try { await uploadProjectThumbnail(job.projectId, videoId); thumbnailStatus = "uploaded"; } catch (error) { thumbnailStatus = "failed"; thumbnailError = error instanceof YouTubeError ? error.message : "The thumbnail could not be uploaded."; } }
  const processing = await pollProcessing(videoId, signal);
  if (processing === "failed") throw new YouTubeError("YouTube accepted the upload but video processing failed.", "PROCESSING_FAILED", 502);
  await update({ status: "completed", progress: 1, uploadedBytes: job.totalBytes, thumbnailStatus, thumbnailError, completedAt: new Date().toISOString(), retryable: false });
}

async function pollProcessing(videoId: string, signal: AbortSignal) {
  for (let attempt = 0; attempt < 8; attempt++) {
    if (attempt) await new Promise<void>((resolve, reject) => { const timeout = setTimeout(resolve, 3000); signal.addEventListener("abort", () => { clearTimeout(timeout); reject(signal.reason); }, { once: true }); });
    const response = await youtubeFetch(`https://www.googleapis.com/youtube/v3/videos?part=processingDetails,status&id=${encodeURIComponent(videoId)}`, { signal });
    if (!response.ok) continue; const body = await response.json() as { items?: Array<{ processingDetails?: { processingStatus?: string } }> }; const status = body.items?.[0]?.processingDetails?.processingStatus;
    if (status === "failed" || status === "terminated") return "failed"; if (!status || status === "succeeded") return "completed";
  }
  return "completed"; // A valid video ID is preserved; YouTube may continue processing asynchronously.
}
