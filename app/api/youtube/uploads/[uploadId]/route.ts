import { NextResponse } from "next/server";
import { youtubeUploadManager } from "@/lib/youtube/youtube-upload-manager";
import { safeYouTubeError } from "@/lib/youtube/youtube-errors";
export const runtime = "nodejs";
export async function DELETE(_request: Request, context: RouteContext<"/api/youtube/uploads/[uploadId]">) { try { return NextResponse.json(await youtubeUploadManager.remove((await context.params).uploadId)); } catch (error) { const safe = safeYouTubeError(error); return NextResponse.json(safe.body, { status: safe.status }); } }
