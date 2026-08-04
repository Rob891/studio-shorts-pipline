import { NextResponse } from "next/server";
import { createAuthorizationUrl } from "@/lib/youtube/youtube-oauth";
import { safeYouTubeError } from "@/lib/youtube/youtube-errors";
export const runtime = "nodejs";
export async function GET() { try { const auth = await createAuthorizationUrl(); const response = NextResponse.redirect(auth.url); response.cookies.set("vss_youtube_oauth_state", auth.state, { httpOnly: true, sameSite: "lax", secure: false, path: "/api/youtube/oauth/callback", maxAge: 600 }); return response; } catch (error) { const safe = safeYouTubeError(error); return NextResponse.redirect(new URL(`/settings?youtube=error&code=${encodeURIComponent(safe.body.error.code)}`, "http://localhost:3000")); } }
