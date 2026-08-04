import { NextResponse } from "next/server";
import { readConnection } from "@/lib/youtube/youtube-token-store";
import { oauthConfig } from "@/lib/youtube/youtube-oauth";
import { safeYouTubeError } from "@/lib/youtube/youtube-errors";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export async function GET() { try { oauthConfig(); const connection = await readConnection(); return NextResponse.json(connection ? { connected: true, channel: connection.channel, connectedAt: connection.connectedAt } : { connected: false, channel: null, connectedAt: null }); } catch (error) { const safe = safeYouTubeError(error); return NextResponse.json({ connected: false, channel: null, connectedAt: null, error: safe.body.error }, { status: safe.status }); } }
