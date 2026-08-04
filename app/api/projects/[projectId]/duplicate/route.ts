import { z } from "zod";
import { projectIdSchema } from "@/lib/media/clip-validation";
import { duplicateProject } from "@/lib/projects/project-operations";
import { projectErrorResponse } from "@/lib/projects/project-route-utils";
import { parseStoredProject } from "@/lib/projects/project-state";
export const runtime = "nodejs";
const schema = z.object({ project: z.unknown(), mode: z.enum(["structure", "full"]) });
export async function POST(request: Request, context: { params: Promise<{ projectId: string }> }) { try { const id = projectIdSchema.parse((await context.params).projectId); const input = schema.parse(await request.json()); const project = parseStoredProject(input.project, id); if (!project || project.id !== id) return Response.json({ error: { code: "INVALID", message: "The project state is invalid." } }, { status: 422 }); return Response.json({ project: await duplicateProject(project, input.mode) }, { status: 201 }); } catch (error) { return projectErrorResponse(error); } }
