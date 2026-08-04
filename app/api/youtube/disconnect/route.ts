import { NextResponse } from "next/server";
import { clearAccessTokenCache } from "@/lib/youtube/youtube-oauth";
import { deleteConnection } from "@/lib/youtube/youtube-token-store";
import { safeYouTubeError } from "@/lib/youtube/youtube-errors";
export const runtime = "nodejs";
export async function POST() { try { await deleteConnection(); clearAccessTokenCache(); return NextResponse.json({ disconnected: true }); } catch (error) { const safe = safeYouTubeError(error); return NextResponse.json(safe.body, { status: safe.status }); } }
