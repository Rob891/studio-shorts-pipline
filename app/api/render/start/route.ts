import { renderManager } from "@/lib/render/render-manager";
import { renderErrorResponse } from "@/lib/render/route-utils";
import { startRenderRequestSchema } from "@/lib/render/render-validation";
import { renderJobSummarySchema } from "@/lib/schemas/render-job";
export const runtime = "nodejs";
export async function POST(request: Request) { let body: unknown; try { body = await request.json(); } catch { return Response.json({ error: { code: "INVALID_JSON", message: "The request body must be valid JSON." } }, { status: 400 }); } const parsed = startRenderRequestSchema.safeParse(body); if (!parsed.success) return Response.json({ error: { code: "INVALID_REQUEST", message: parsed.error.issues[0]?.message ?? "The render request is invalid." } }, { status: 422 }); try { const url = new URL(request.url); const mediaBaseUrl = process.env.RENDER_MEDIA_BASE_URL || `http://127.0.0.1:${url.port || "3000"}`; return Response.json({ job: renderJobSummarySchema.parse(await renderManager.start(parsed.data, mediaBaseUrl)) }, { status: 202 }); } catch (error) { return renderErrorResponse(error); } }
