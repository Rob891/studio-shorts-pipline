import { z } from "zod";
import { renderManager } from "@/lib/render/render-manager";
import { renderJobSummarySchema } from "@/lib/schemas/render-job";
export const runtime = "nodejs"; const idSchema = z.string().uuid();
export async function GET(_request: Request, context: { params: Promise<{ renderId: string }> }) { const id = idSchema.safeParse((await context.params).renderId); if (!id.success) return Response.json({ error: { code: "INVALID_RENDER", message: "The render ID is invalid." } }, { status: 422 }); const job = await renderManager.status(id.data); if (!job) return Response.json({ error: { code: "NOT_FOUND", message: "The render job was not found." } }, { status: 404 }); return Response.json({ job: renderJobSummarySchema.parse(job) }); }
