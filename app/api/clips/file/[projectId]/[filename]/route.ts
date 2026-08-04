import { stat } from "node:fs/promises";

import { clipFilenameSchema, projectIdSchema } from "@/lib/media/clip-validation";
import { readClipIndex } from "@/lib/media/clip-storage";
import { clipFilePath } from "@/lib/media/media-paths";
import { createCancellationSafeFileStream } from "@/lib/media/file-stream";

export const runtime = "nodejs";
const MAX_RANGE_BYTES = 8 * 1024 * 1024;

export async function GET(request: Request, context: { params: Promise<{ projectId: string; filename: string }> }) {
  const params = await context.params; const project = projectIdSchema.safeParse(params.projectId); const filename = clipFilenameSchema.safeParse(params.filename);
  if (!project.success || !filename.success) return Response.json({ error: { code: "INVALID_PATH", message: "The clip path is invalid." } }, { status: 400 });
  try {
    const clip = (await readClipIndex(project.data)).find((item) => item.filename === filename.data);
    if (!clip) return Response.json({ error: { code: "NOT_FOUND", message: "The clip was not found." } }, { status: 404 });
    const path = clipFilePath(project.data, filename.data); const info = await stat(path); const range = request.headers.get("range");
    const common = { "Content-Type": clip.mimeType, "Accept-Ranges": "bytes", "Cache-Control": "no-store", "Content-Disposition": `inline; filename="${clip.filename}"` };
    if (!range) return new Response(createCancellationSafeFileStream(path, 0, info.size - 1), { status: 200, headers: { ...common, "Content-Length": String(info.size) } });
    const match = /^bytes=(\d*)-(\d*)$/.exec(range); if (!match) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    const start = match[1] ? Number(match[1]) : 0; const requestedEnd = match[2] ? Math.min(Number(match[2]), info.size - 1) : info.size - 1; const end = Math.min(requestedEnd, start + MAX_RANGE_BYTES - 1);
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || start >= info.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    return new Response(createCancellationSafeFileStream(path, start, end), { status: 206, headers: { ...common, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${info.size}` } });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return Response.json({ error: { code: "MISSING_FILE", message: "This clip file is missing from local storage." } }, { status: 404 });
    return Response.json({ error: { code: "STREAM_FAILED", message: "The clip could not be streamed." } }, { status: 500 });
  }
}
