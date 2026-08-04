import { z } from "zod";
import { deleteRenderRecord, findRenderJob } from "@/lib/render/render-storage";
import { renderErrorResponse } from "@/lib/render/route-utils";
import { RenderError } from "@/lib/render/render-errors";
export const runtime = "nodejs";
export async function DELETE(_request: Request, context: { params: Promise<{ renderId: string }> }) { const id = z.string().uuid().safeParse((await context.params).renderId); if (!id.success) return Response.json({ error: { code: "INVALID_RENDER", message: "The render ID is invalid." } }, { status: 422 }); try { const job = await findRenderJob(id.data); if (!job) throw new RenderError("The render job was not found.", "NOT_FOUND"); return Response.json(await deleteRenderRecord(job)); } catch (error) { return renderErrorResponse(error); } }
