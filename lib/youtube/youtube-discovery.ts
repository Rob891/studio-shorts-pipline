import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";

const API_ROOT = "https://www.googleapis.com/youtube/v3";
const run = promisify(execFile);

export type YouTubeSearchVideo = {
  videoId: string;
  title: string;
  channel: string;
  duration: string | null;
  published: string | null;
  thumbnailUrl: string | null;
  youtubeUrl: string;
  license: "creativeCommon" | "youtube";
  downloadable: boolean;
};

type YouTubeItem = {
  id?: string | { videoId?: string };
  snippet?: { title?: string; channelTitle?: string; publishedAt?: string; thumbnails?: Record<string, { url?: string }> };
  contentDetails?: { duration?: string };
  status?: { license?: string; embeddable?: boolean; privacyStatus?: string };
};

function apiKey() {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new Error("Add YOUTUBE_API_KEY to .env.local before using YouTube search or downloads.");
  return key;
}

async function youtube(path: string, params: Record<string, string>) {
  const url = new URL(`${API_ROOT}/${path}`);
  Object.entries({ ...params, key: apiKey() }).forEach(([key, value]) => url.searchParams.set(key, value));
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
  const body = await response.json().catch(() => null) as { items?: YouTubeItem[]; error?: { message?: string } } | null;
  if (!response.ok) throw new Error(body?.error?.message || "YouTube could not complete the request.");
  return body?.items ?? [];
}

function bestThumbnail(thumbnails?: Record<string, { url?: string }>) {
  return thumbnails?.maxres?.url ?? thumbnails?.standard?.url ?? thumbnails?.high?.url ?? thumbnails?.medium?.url ?? thumbnails?.default?.url ?? null;
}

function formatDuration(value?: string) {
  if (!value) return null;
  const match = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return null;
  const hours = Number(match[1] ?? 0); const minutes = Number(match[2] ?? 0); const seconds = Number(match[3] ?? 0);
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}` : `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function normalize(item: YouTubeItem, requireEmbeddable = false): YouTubeSearchVideo | null {
  if (typeof item.id !== "string" || !item.snippet?.title || item.status?.privacyStatus !== "public" || (requireEmbeddable && item.status.embeddable === false)) return null;
  const license = item.status?.license === "creativeCommon" ? "creativeCommon" : "youtube";
  return { videoId: item.id, title: item.snippet.title, channel: item.snippet.channelTitle ?? "Unknown channel", duration: formatDuration(item.contentDetails?.duration), published: item.snippet.publishedAt ?? null, thumbnailUrl: bestThumbnail(item.snippet.thumbnails), youtubeUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(item.id)}`, license, downloadable: item.status?.embeddable !== false };
}

export async function getStandardLicensedYouTubeVideo(videoId: string) {
  const items = await youtube("videos", { part: "snippet,contentDetails,status", id: videoId });
  const video = items.length ? normalize(items[0], true) : null;
  return video?.license === "youtube" ? video : null;
}

export async function searchYouTubeVideos(query: string) {
  const executable = process.env.YT_DLP_PATH || join(process.cwd(), "voice-service", ".venv", "bin", "yt-dlp");
  const realFootageQuery = `${query} -gameplay -efootball -"EA Sports FC" -"career mode" -"ultimate team"`;
  const { stdout } = await run(executable, ["--flat-playlist", "--dump-single-json", "--playlist-end", "24", "--no-warnings", `ytsearch24:${realFootageQuery}`], { timeout: 30_000, maxBuffer: 8 * 1024 * 1024 });
  const response = JSON.parse(stdout) as { entries?: Array<{ id?: string; title?: string; description?: string; channel?: string; uploader?: string; duration?: number; timestamp?: number; thumbnails?: Array<{ url?: string }> }> };
  const gamingPattern = /\b(gameplay|efootball|ea\s+sports\s+fc|fifa\s+(?:1[5-9]|2[0-5])|fc\s*2[4-7]|pes\s*20\d{2}|career\s+mode|ultimate\s+team|football\s+manager)\b/i;
  const candidates = (response.entries ?? []).filter((entry) => !gamingPattern.test(`${entry.title ?? ""} ${entry.description ?? ""}`)).flatMap((entry): YouTubeSearchVideo[] => {
    if (!entry.id || !entry.title) return [];
    const duration = typeof entry.duration === "number" ? (entry.duration >= 3600 ? `${Math.floor(entry.duration / 3600)}:${String(Math.floor(entry.duration % 3600 / 60)).padStart(2, "0")}:${String(Math.floor(entry.duration % 60)).padStart(2, "0")}` : `${Math.floor(entry.duration / 60)}:${String(Math.floor(entry.duration % 60)).padStart(2, "0")}`) : null;
    return [{ videoId: entry.id, title: entry.title, channel: entry.channel ?? entry.uploader ?? "Unknown channel", duration, published: entry.timestamp ? new Date(entry.timestamp * 1000).toISOString() : null, thumbnailUrl: entry.thumbnails?.at(-1)?.url ?? null, youtubeUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(entry.id)}`, license: "youtube", downloadable: true }];
  });
  if (!candidates.length) return [];
  const statuses = await youtube("videos", { part: "status", id: candidates.map((video) => video.videoId).join(",") });
  const standardLicenseIds = new Set(statuses.filter((item) => item.status?.privacyStatus === "public" && item.status.license === "youtube").map((item) => item.id).filter((id): id is string => typeof id === "string"));
  return candidates.filter((video) => standardLicenseIds.has(video.videoId)).slice(0, 12);
}
