import { YouTubeError } from "@/lib/youtube/youtube-errors";
export type OAuthTokenResult = { access_token: string; refresh_token?: string; expires_in?: number };
export async function requestOAuthToken(params: URLSearchParams, fetcher: typeof fetch = fetch): Promise<OAuthTokenResult> {
  const response = await fetcher("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: params, signal: AbortSignal.timeout(20_000) });
  const body = await response.json().catch(() => ({})) as Partial<OAuthTokenResult> & { error?: string };
  if (!response.ok || !body.access_token) throw new YouTubeError(body.error === "invalid_grant" ? "Your YouTube access was revoked. Connect the channel again." : "Google could not authorize the YouTube connection.", body.error === "invalid_grant" ? "TOKEN_REVOKED" : "OAUTH_EXCHANGE_FAILED", 401);
  return body as OAuthTokenResult;
}
export function requestRefreshToken(config: { clientId: string; clientSecret: string }, refreshToken: string, fetcher: typeof fetch = fetch) { return requestOAuthToken(new URLSearchParams({ refresh_token: refreshToken, client_id: config.clientId, client_secret: config.clientSecret, grant_type: "refresh_token" }), fetcher); }
