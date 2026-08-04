import { stat } from "node:fs/promises";
import { z } from "zod";

import { createCancellationSafeFileStream } from "@/lib/media/file-stream";
import { narrationFilePath } from "@/lib/render/render-paths";

const paramsSchema = z.object({ projectId: z.string().regex(/^[A-Za-z0-9_-]+$/), filename: z.string().regex(/^narration-[a-f0-9]{12}\.wav$/) });
const MAX_RANGE_BYTES = 8 * 1024 * 1024;

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ projectId: string; filename: string }> }) {
  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) return Response.json({ error: { code: "INVALID_AUDIO_PATH", message: "The narration audio path is invalid." } }, { status: 400 });
  try {
    const path = narrationFilePath(parsed.data.projectId, parsed.data.filename); const info = await stat(path); const range = request.headers.get("range");
    const common = { "Content-Type": "audio/wav", "Accept-Ranges": "bytes", "Cache-Control": "no-store", "Content-Disposition": `inline; filename="${parsed.data.filename}"` };
    if (!range) return new Response(createCancellationSafeFileStream(path, 0, info.size - 1), { status: 200, headers: { ...common, "Content-Length": String(info.size) } });
    const match = /^bytes=(\d*)-(\d*)$/.exec(range); if (!match) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    const start = match[1] ? Number(match[1]) : 0; const requestedEnd = match[2] ? Math.min(Number(match[2]), info.size - 1) : info.size - 1; const end = Math.min(requestedEnd, start + MAX_RANGE_BYTES - 1);
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || start >= info.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    return new Response(createCancellationSafeFileStream(path, start, end), { status: 206, headers: { ...common, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${info.size}` } });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return Response.json({ error: { code: "NOT_FOUND", message: "The narration audio file was not found." } }, { status: 404 });
    return Response.json({ error: { code: "STREAM_FAILED", message: "The narration audio could not be streamed." } }, { status: 500 });
  }
}
