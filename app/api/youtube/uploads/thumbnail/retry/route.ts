import { NextRequest, NextResponse } from "next/server";
import { uploadActionSchema } from "@/lib/schemas/youtube";
import { findUploadJob, saveUploadJob } from "@/lib/youtube/youtube-upload-history";
import { uploadProjectThumbnail } from "@/lib/youtube/youtube-thumbnail";
import { safeYouTubeError, YouTubeError } from "@/lib/youtube/youtube-errors";
export const runtime = "nodejs";
export async function POST(request: NextRequest) { try { const parsed = uploadActionSchema.safeParse(await request.json()); if (!parsed.success) throw new YouTubeError("Invalid upload ID.", "INVALID_UPLOAD", 422); const job = await findUploadJob(parsed.data.uploadId); if (!job?.videoId) throw new YouTubeError("The video must finish uploading before its thumbnail can be retried.", "VIDEO_ID_MISSING", 409); await uploadProjectThumbnail(job.projectId, job.videoId); const updated = { ...job, thumbnailStatus: "uploaded" as const, thumbnailError: null, updatedAt: new Date().toISOString() }; await saveUploadJob(updated); return NextResponse.json({ job: updated }); } catch (error) { const safe = safeYouTubeError(error); return NextResponse.json(safe.body, { status: safe.status }); } }
