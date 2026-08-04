import { clipIdSchema, clipUpdateSchema, projectIdSchema } from "@/lib/media/clip-validation";
import { deleteClip, updateClip } from "@/lib/media/clip-storage";
import { mediaErrorResponse } from "@/lib/media/route-utils";

export const runtime = "nodejs";

async function parseParams(context: { params: Promise<{ projectId: string; clipId: string }> }) {
  const params = await context.params; return { project: projectIdSchema.safeParse(params.projectId), clip: clipIdSchema.safeParse(params.clipId) };
}

export async function PATCH(request: Request, context: { params: Promise<{ projectId: string; clipId: string }> }) {
  const params = await parseParams(context); if (!params.project.success || !params.clip.success) return Response.json({ error: { code: "INVALID_PATH", message: "The clip path is invalid." } }, { status: 422 });
  let body: unknown; try { body = await request.json(); } catch { return Response.json({ error: { code: "INVALID_JSON", message: "The request body must be valid JSON." } }, { status: 400 }); }
  const updates = clipUpdateSchema.safeParse(body); if (!updates.success) return Response.json({ error: { code: "INVALID_REQUEST", message: updates.error.issues[0]?.message ?? "The clip changes are invalid." } }, { status: 422 });
  try { return Response.json({ clip: await updateClip(params.project.data, params.clip.data, updates.data) }); } catch (error) { return mediaErrorResponse(error); }
}

export async function DELETE(_request: Request, context: { params: Promise<{ projectId: string; clipId: string }> }) {
  const params = await parseParams(context); if (!params.project.success || !params.clip.success) return Response.json({ error: { code: "INVALID_PATH", message: "The clip path is invalid." } }, { status: 422 });
  try { return Response.json(await deleteClip(params.project.data, params.clip.data)); } catch (error) { return mediaErrorResponse(error); }
}
