import { z } from "zod";
import { renderManager } from "@/lib/render/render-manager";
import { renderErrorResponse } from "@/lib/render/route-utils";
import { renderJobSummarySchema } from "@/lib/schemas/render-job";
const schema = z.object({ renderId: z.string().uuid() }); export const runtime = "nodejs";
export async function POST(request: Request) { let body: unknown; try { body = await request.json(); } catch { return Response.json({ error: { code: "INVALID_JSON", message: "The request body must be valid JSON." } }, { status: 400 }); } const parsed = schema.safeParse(body); if (!parsed.success) return Response.json({ error: { code: "INVALID_RENDER", message: "The render ID is invalid." } }, { status: 422 }); try { return Response.json({ job: renderJobSummarySchema.parse(await renderManager.cancel(parsed.data.renderId)) }); } catch (error) { return renderErrorResponse(error); } }
