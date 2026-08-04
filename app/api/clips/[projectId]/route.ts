import { clipIdSchema, clipUpdateSchema, projectIdSchema } from "@/lib/media/clip-validation";
import { deleteClip, listClips, updateClip } from "@/lib/media/clip-storage";
import { mediaErrorResponse } from "@/lib/media/route-utils";

export const runtime = "nodejs";

async function parameters(context: { params: Promise<{ projectId: string }> }) { return projectIdSchema.safeParse((await context.params).projectId); }

export async function GET(_request: Request, context: { params: Promise<{ projectId: string }> }) {
  const parsed = await parameters(context);
  if (!parsed.success) return Response.json({ error: { code: "INVALID_PROJECT", message: "The project ID is invalid." } }, { status: 422 });
  try { return Response.json(await listClips(parsed.data)); } catch (error) { return mediaErrorResponse(error); }
}

export async function PATCH(request: Request, context: { params: Promise<{ projectId: string }> }) {
  const project = await parameters(context); if (!project.success) return Response.json({ error: { code: "INVALID_PROJECT", message: "The project ID is invalid." } }, { status: 422 });
  let body: unknown; try { body = await request.json(); } catch { return Response.json({ error: { code: "INVALID_JSON", message: "The request body must be valid JSON." } }, { status: 400 }); }
  const envelope = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const clipId = clipIdSchema.safeParse(envelope.clipId); const updates = clipUpdateSchema.safeParse(envelope.updates);
  if (!clipId.success || !updates.success) return Response.json({ error: { code: "INVALID_REQUEST", message: updates.success ? "The clip ID is invalid." : updates.error.issues[0]?.message ?? "The clip changes are invalid." } }, { status: 422 });
  try { return Response.json({ clip: await updateClip(project.data, clipId.data, updates.data) }); } catch (error) { return mediaErrorResponse(error); }
}

export async function DELETE(request: Request, context: { params: Promise<{ projectId: string }> }) {
  const project = await parameters(context); if (!project.success) return Response.json({ error: { code: "INVALID_PROJECT", message: "The project ID is invalid." } }, { status: 422 });
  let body: unknown; try { body = await request.json(); } catch { return Response.json({ error: { code: "INVALID_JSON", message: "The request body must be valid JSON." } }, { status: 400 }); }
  const clipId = clipIdSchema.safeParse(body && typeof body === "object" && "clipId" in body ? body.clipId : null);
  if (!clipId.success) return Response.json({ error: { code: "INVALID_CLIP", message: "The clip ID is invalid." } }, { status: 422 });
  try { return Response.json(await deleteClip(project.data, clipId.data)); } catch (error) { return mediaErrorResponse(error); }
}
