import { z } from "zod";
import { projectIdSchema } from "@/lib/media/clip-validation";
import { deleteProjectFiles, renameProject } from "@/lib/projects/project-operations";
import { projectErrorResponse } from "@/lib/projects/project-route-utils";
import { parseStoredProject } from "@/lib/projects/project-state";
import { projectNameSchema } from "@/lib/schemas/project-management";
import { renderManager } from "@/lib/render/render-manager";
export const runtime = "nodejs";
const patchSchema = z.object({ project: z.unknown(), name: projectNameSchema });
async function id(context: { params: Promise<{ projectId: string }> }) { return projectIdSchema.parse((await context.params).projectId); }
export async function PATCH(request: Request, context: { params: Promise<{ projectId: string }> }) { try { const projectId = await id(context); const parsed = patchSchema.parse(await request.json()); const project = parseStoredProject(parsed.project, projectId); if (!project || project.id !== projectId) return Response.json({ error: { code: "INVALID", message: "The project state is invalid." } }, { status: 422 }); return Response.json({ project: renameProject(project, parsed.name) }); } catch (error) { return projectErrorResponse(error); } }
export async function DELETE(_request: Request, context: { params: Promise<{ projectId: string }> }) { try { const projectId = await id(context); const active = (await renderManager.history(projectId)).filter((job) => ["queued", "preparing", "rendering", "encoding", "finalizing"].includes(job.status)); for (const job of active) await renderManager.cancel(job.id); await deleteProjectFiles(projectId); return Response.json({ deleted: true, cancelledRenders: active.length }); } catch (error) { return projectErrorResponse(error); } }
