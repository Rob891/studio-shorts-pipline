import { NextResponse } from "next/server";
import { youtubeUploadManager } from "@/lib/youtube/youtube-upload-manager";
import { safeYouTubeError } from "@/lib/youtube/youtube-errors";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export async function GET(_request: Request, context: RouteContext<"/api/youtube/uploads/status/[uploadId]">) { try { const { uploadId } = await context.params; return NextResponse.json({ job: await youtubeUploadManager.status(uploadId) }); } catch (error) { const safe = safeYouTubeError(error); return NextResponse.json(safe.body, { status: safe.status }); } }
