import "server-only";
import { youtubeChannelSchema } from "@/lib/schemas/youtube";
import { youtubeFetch } from "@/lib/youtube/youtube-client";
import { YouTubeError } from "@/lib/youtube/youtube-errors";

export async function fetchConnectedChannel() {
  const response = await youtubeFetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true");
  if (!response.ok) throw new YouTubeError("The connected YouTube channel could not be read.", "CHANNEL_FAILED", 502, true);
  const body = await response.json() as { items?: Array<{ id?: string; snippet?: { title?: string; thumbnails?: { default?: { url?: string } } } }> };
  const item = body.items?.[0]; if (!item?.id || !item.snippet?.title) throw new YouTubeError("No YouTube channel was found for this Google account.", "CHANNEL_MISSING", 404);
  return youtubeChannelSchema.parse({ id: item.id, name: item.snippet.title, thumbnailUrl: item.snippet.thumbnails?.default?.url ?? null });
}

export async function fetchChannelWithAccessToken(accessToken: string) {
  const response = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new YouTubeError("The selected Google account could not provide a YouTube channel.", "CHANNEL_FAILED", 502);
  const body = await response.json() as { items?: Array<{ id?: string; snippet?: { title?: string; thumbnails?: { default?: { url?: string } } } }> };
  const item = body.items?.[0]; if (!item?.id || !item.snippet?.title) throw new YouTubeError("No YouTube channel was found for this Google account.", "CHANNEL_MISSING", 404);
  return youtubeChannelSchema.parse({ id: item.id, name: item.snippet.title, thumbnailUrl: item.snippet.thumbnails?.default?.url ?? null });
}
