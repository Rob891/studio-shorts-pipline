import { NextRequest, NextResponse } from "next/server";
import { uploadActionSchema } from "@/lib/schemas/youtube";
import { youtubeUploadManager } from "@/lib/youtube/youtube-upload-manager";
import { safeYouTubeError, YouTubeError } from "@/lib/youtube/youtube-errors";
export const runtime = "nodejs";
export async function POST(request: NextRequest) { try { const parsed = uploadActionSchema.safeParse(await request.json()); if (!parsed.success) throw new YouTubeError("Invalid upload ID.", "INVALID_UPLOAD", 422); return NextResponse.json({ job: await youtubeUploadManager.retry(parsed.data.uploadId) }, { status: 202 }); } catch (error) { const safe = safeYouTubeError(error); return NextResponse.json(safe.body, { status: safe.status }); } }
