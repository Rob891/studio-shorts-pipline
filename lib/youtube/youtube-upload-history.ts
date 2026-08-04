import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { MEDIA_ROOT } from "@/lib/media/media-paths";
import { projectIdSchema } from "@/lib/media/clip-validation";
import { youtubeUploadJobSchema, type YouTubeUploadJob } from "@/lib/schemas/youtube";
import { YouTubeError } from "@/lib/youtube/youtube-errors";
import { recoverInterruptedUploadJobs } from "@/lib/youtube/youtube-upload-recovery";

function directory(projectId: string) { projectIdSchema.parse(projectId); const path = resolve(MEDIA_ROOT, projectId, "youtube"); if (!path.startsWith(`${MEDIA_ROOT}/`)) throw new YouTubeError("Invalid project.", "INVALID_PROJECT"); return path; }
function indexPath(projectId: string) { return resolve(directory(projectId), "index.json"); }
export async function readUploadHistory(projectId: string) { try { return youtubeUploadJobSchema.array().parse(JSON.parse(await readFile(indexPath(projectId), "utf8"))).sort((a, b) => b.startedAt.localeCompare(a.startedAt)); } catch (error) { if (error instanceof Error && "code" in error && error.code === "ENOENT") return []; if (error instanceof YouTubeError) throw error; throw new YouTubeError("Local YouTube publish history is corrupt.", "HISTORY_CORRUPT", 500); } }
export async function writeUploadHistory(projectId: string, jobs: YouTubeUploadJob[]) { const dir = directory(projectId); await mkdir(dir, { recursive: true }); const target = indexPath(projectId); const temp = `${target}.${randomUUID()}.tmp`; try { await writeFile(temp, JSON.stringify(youtubeUploadJobSchema.array().parse(jobs), null, 2), { flag: "wx", mode: 0o600 }); await rename(temp, target); } catch (error) { await unlink(temp).catch(() => undefined); if (error instanceof YouTubeError) throw error; throw new YouTubeError("Publish history could not be saved.", "HISTORY_WRITE_FAILED", 500, true); } }
export async function saveUploadJob(job: YouTubeUploadJob) { const jobs = await readUploadHistory(job.projectId); const i = jobs.findIndex((item) => item.id === job.id); if (i >= 0) jobs[i] = youtubeUploadJobSchema.parse(job); else jobs.unshift(youtubeUploadJobSchema.parse(job)); await writeUploadHistory(job.projectId, jobs); return job; }
export async function findUploadJob(uploadId: string) { const projects = await readdir(MEDIA_ROOT, { withFileTypes: true }).catch(() => []); for (const project of projects) { if (!project.isDirectory()) continue; const job = (await readUploadHistory(project.name).catch(() => [])).find((item) => item.id === uploadId); if (job) return job; } return null; }
export async function recoverAllInterruptedUploads() { const projects = await readdir(MEDIA_ROOT, { withFileTypes: true }).catch(() => []); for (const project of projects) { if (!project.isDirectory()) continue; const jobs = await readUploadHistory(project.name).catch(() => []); const recovered = recoverInterruptedUploadJobs(jobs); if (JSON.stringify(jobs) !== JSON.stringify(recovered)) await writeUploadHistory(project.name, recovered); } }
export async function removeUploadHistoryEntry(job: YouTubeUploadJob) { if (["queued", "authenticating", "uploading", "processing"].includes(job.status)) throw new YouTubeError("Cancel this upload before removing its local history.", "UPLOAD_ACTIVE", 409); await writeUploadHistory(job.projectId, (await readUploadHistory(job.projectId)).filter((item) => item.id !== job.id)); }
