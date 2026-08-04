import "server-only";
import { randomBytes } from "node:crypto";
import { deleteConnection, readConnection, saveOAuthState } from "@/lib/youtube/youtube-token-store";
import { YouTubeError } from "@/lib/youtube/youtube-errors";
import { requestOAuthToken, requestRefreshToken } from "@/lib/youtube/youtube-oauth-http";

export const YOUTUBE_SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"] as const;
type Fetcher = typeof fetch;
let cachedAccess: { token: string; expiresAt: number } | null = null;

export function oauthConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID; const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI || "http://localhost:3000/api/youtube/oauth/callback";
  if (!clientId || !clientSecret) throw new YouTubeError("Google OAuth is not configured. Add the YouTube credentials to .env.local.", "YOUTUBE_NOT_CONFIGURED", 503);
  if (redirectUri !== "http://localhost:3000/api/youtube/oauth/callback") throw new YouTubeError("The configured YouTube OAuth redirect URI is not allowed for this local application.", "INVALID_REDIRECT_URI", 503);
  return { clientId, clientSecret, redirectUri };
}

export async function createAuthorizationUrl() {
  const config = oauthConfig(); const state = randomBytes(32).toString("base64url"); await saveOAuthState(state);
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: config.redirectUri, response_type: "code", scope: YOUTUBE_SCOPES.join(" "), access_type: "offline", include_granted_scopes: "true", prompt: "consent", state }).toString();
  return { url: url.toString(), state };
}

export async function exchangeAuthorizationCode(code: string, fetcher: Fetcher = fetch) { const c = oauthConfig(); return requestOAuthToken(new URLSearchParams({ code, client_id: c.clientId, client_secret: c.clientSecret, redirect_uri: c.redirectUri, grant_type: "authorization_code" }), fetcher); }
export async function refreshAccessToken(refreshToken: string, fetcher: Fetcher = fetch) { const c = oauthConfig(); return requestRefreshToken(c, refreshToken, fetcher); }
export async function getAccessToken(fetcher: Fetcher = fetch) { if (cachedAccess && cachedAccess.expiresAt > Date.now() + 60_000) return cachedAccess.token; const connection = await readConnection(); if (!connection) throw new YouTubeError("Connect a YouTube channel before publishing.", "NOT_CONNECTED", 401); try { const result = await refreshAccessToken(connection.refreshToken, fetcher); cachedAccess = { token: result.access_token!, expiresAt: Date.now() + (result.expires_in ?? 3600) * 1000 }; return cachedAccess.token; } catch (error) { if (error instanceof YouTubeError && error.code === "TOKEN_REVOKED") await deleteConnection(); throw error; } }
export function clearAccessTokenCache() { cachedAccess = null; }
