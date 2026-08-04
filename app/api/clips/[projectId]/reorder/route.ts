import { projectIdSchema, reorderClipsSchema } from "@/lib/media/clip-validation";
import { reorderClips } from "@/lib/media/clip-storage";
import { mediaErrorResponse } from "@/lib/media/route-utils";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ projectId: string }> }) {
  const project = projectIdSchema.safeParse((await context.params).projectId); if (!project.success) return Response.json({ error: { code: "INVALID_PROJECT", message: "The project ID is invalid." } }, { status: 422 });
  let body: unknown; try { body = await request.json(); } catch { return Response.json({ error: { code: "INVALID_JSON", message: "The request body must be valid JSON." } }, { status: 400 }); }
  const parsed = reorderClipsSchema.safeParse(body); if (!parsed.success) return Response.json({ error: { code: "INVALID_ORDER", message: "The requested clip order is invalid." } }, { status: 422 });
  try { return Response.json({ clips: await reorderClips(project.data, parsed.data.clipIds) }); } catch (error) { return mediaErrorResponse(error); }
}
