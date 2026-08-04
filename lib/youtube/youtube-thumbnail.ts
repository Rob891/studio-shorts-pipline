import "server-only";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { readThumbnail } from "@/lib/projects/project-thumbnail";
import { thumbnailFilePath } from "@/lib/projects/project-paths";
import { youtubeFetch } from "@/lib/youtube/youtube-client";
import { YouTubeError } from "@/lib/youtube/youtube-errors";

export async function uploadProjectThumbnail(projectId: string, videoId: string) {
  const thumbnail = await readThumbnail(projectId); if (!thumbnail || !["jpeg"].includes(thumbnail.format)) throw new YouTubeError("Generate a JPEG project thumbnail before uploading it to YouTube.", "THUMBNAIL_MISSING", 404);
  if (thumbnail.width < 320 || thumbnail.height < 180) throw new YouTubeError("The project thumbnail is too small for YouTube.", "THUMBNAIL_DIMENSIONS", 422);
  const path = thumbnailFilePath(projectId, thumbnail.filename); const file = await stat(path).catch(() => null); if (!file || file.size > 2 * 1024 * 1024) throw new YouTubeError("The YouTube thumbnail must be no larger than 2 MB.", "THUMBNAIL_SIZE", 422);
  const response = await youtubeFetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(videoId)}&uploadType=media`, { method: "POST", headers: { "content-type": "image/jpeg", "content-length": String(file.size) }, body: createReadStream(path) as unknown as BodyInit, duplex: "half" } as RequestInit & { duplex: "half" }, 60_000);
  if (!response.ok) throw new YouTubeError("The video was uploaded, but YouTube rejected its thumbnail.", "THUMBNAIL_REJECTED", 422, true);
}
