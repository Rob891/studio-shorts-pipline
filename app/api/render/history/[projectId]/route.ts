import { projectIdSchema } from "@/lib/media/clip-validation";
import { renderManager } from "@/lib/render/render-manager";
import { renderErrorResponse } from "@/lib/render/route-utils";
import { renderJobSummarySchema } from "@/lib/schemas/render-job";
export const runtime = "nodejs";
export async function GET(_request: Request, context: { params: Promise<{ projectId: string }> }) { const id = projectIdSchema.safeParse((await context.params).projectId); if (!id.success) return Response.json({ error: { code: "INVALID_PROJECT", message: "The project ID is invalid." } }, { status: 422 }); try { return Response.json({ jobs: (await renderManager.history(id.data)).map((job) => renderJobSummarySchema.parse(job)) }); } catch (error) { return renderErrorResponse(error); } }
