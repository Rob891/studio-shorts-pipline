import { NextRequest, NextResponse } from "next/server";
import { exchangeAuthorizationCode } from "@/lib/youtube/youtube-oauth";
import { fetchChannelWithAccessToken } from "@/lib/youtube/youtube-channel";
import { consumeOAuthState, saveConnection } from "@/lib/youtube/youtube-token-store";
import { safeYouTubeError, YouTubeError } from "@/lib/youtube/youtube-errors";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  const destination = new URL("/settings", request.url); const returnedState = request.nextUrl.searchParams.get("state"); const cookieState = request.cookies.get("vss_youtube_oauth_state")?.value;
  try {
    if (request.nextUrl.searchParams.get("error")) throw new YouTubeError("YouTube connection was cancelled.", "OAUTH_DENIED", 400);
    if (!returnedState || !cookieState || returnedState !== cookieState || !(await consumeOAuthState(returnedState))) throw new YouTubeError("The YouTube connection request expired or failed its security check.", "INVALID_OAUTH_STATE", 400);
    const code = request.nextUrl.searchParams.get("code"); if (!code) throw new YouTubeError("Google did not return an authorization code.", "INVALID_CALLBACK", 400);
    const tokens = await exchangeAuthorizationCode(code); if (!tokens.refresh_token) throw new YouTubeError("Google did not return offline access. Disconnect the app in your Google account and reconnect.", "REFRESH_TOKEN_MISSING", 400);
    const channel = await fetchChannelWithAccessToken(tokens.access_token!); await saveConnection(tokens.refresh_token, channel); destination.searchParams.set("youtube", "connected");
  } catch (error) { const safe = safeYouTubeError(error); destination.searchParams.set("youtube", "error"); destination.searchParams.set("code", safe.body.error.code); }
  const response = NextResponse.redirect(destination); response.cookies.delete("vss_youtube_oauth_state"); return response;
}
