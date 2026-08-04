import "server-only";
import { stat } from "node:fs/promises";
import { findRenderJob } from "@/lib/render/render-storage";
import { renderOutputPath } from "@/lib/render/render-paths";
import { startYoutubeUploadSchema } from "@/lib/schemas/youtube";
import { YouTubeError } from "@/lib/youtube/youtube-errors";

export async function validateUploadStart(input: unknown) {
  const parsed = startYoutubeUploadSchema.safeParse(input); if (!parsed.success) throw new YouTubeError(parsed.error.issues[0]?.message ?? "Invalid publishing details.", "INVALID_METADATA", 422);
  const render = await findRenderJob(parsed.data.renderId); if (!render || render.projectId !== parsed.data.projectId) throw new YouTubeError("That completed render does not belong to this project.", "RENDER_OWNERSHIP_FAILED", 404);
  if (render.status !== "completed" || !render.filename || !render.fileSizeBytes) throw new YouTubeError("Select a completed, valid render before publishing.", "RENDER_NOT_COMPLETED", 409);
  const path = renderOutputPath(render.projectId, render.filename); const file = await stat(path).catch(() => null); if (!file?.isFile() || file.size <= 0) throw new YouTubeError("The selected MP4 is missing. Render it again before publishing.", "RENDER_MISSING", 404);
  return { request: parsed.data, render, path, fileSizeBytes: file.size };
}
