import { NextResponse } from "next/server";
import { projectIdSchema } from "@/lib/media/clip-validation";
import { readUploadHistory } from "@/lib/youtube/youtube-upload-history";
import { safeYouTubeError, YouTubeError } from "@/lib/youtube/youtube-errors";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export async function GET(_request: Request, context: RouteContext<"/api/youtube/uploads/history/[projectId]">) { try { const parsed = projectIdSchema.safeParse((await context.params).projectId); if (!parsed.success) throw new YouTubeError("Invalid project.", "INVALID_PROJECT", 422); return NextResponse.json({ jobs: await readUploadHistory(parsed.data) }); } catch (error) { const safe = safeYouTubeError(error); return NextResponse.json(safe.body, { status: safe.status }); } }
