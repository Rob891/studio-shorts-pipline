import "server-only";
import { getAccessToken } from "@/lib/youtube/youtube-oauth";
import { YouTubeError } from "@/lib/youtube/youtube-errors";

export async function youtubeFetch(url: string, init: RequestInit = {}, timeoutMs = 30_000) {
  const token = await getAccessToken();
  const response = await fetch(url, { ...init, headers: { ...init.headers, authorization: `Bearer ${token}` }, signal: init.signal ?? AbortSignal.timeout(timeoutMs) });
  if (response.status === 401) throw new YouTubeError("Your YouTube connection has expired or was revoked. Reconnect and try again.", "TOKEN_REVOKED", 401);
  if (response.status === 403) { const text = await response.text(); const quota = /quotaExceeded|dailyLimitExceeded/i.test(text); throw new YouTubeError(quota ? "YouTube API quota has been exceeded. Try again after the quota resets." : "This channel does not have permission to complete that YouTube action.", quota ? "QUOTA_EXCEEDED" : "YOUTUBE_FORBIDDEN", 403, quota); }
  return response;
}
