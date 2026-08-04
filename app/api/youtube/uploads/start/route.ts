import { NextRequest, NextResponse } from "next/server";
import { youtubeUploadManager } from "@/lib/youtube/youtube-upload-manager";
import { safeYouTubeError } from "@/lib/youtube/youtube-errors";
export const runtime = "nodejs";
export async function POST(request: NextRequest) { try { const job = await youtubeUploadManager.start(await request.json()); return NextResponse.json({ job }, { status: 202 }); } catch (error) { const safe = safeYouTubeError(error); return NextResponse.json(safe.body, { status: safe.status }); } }
