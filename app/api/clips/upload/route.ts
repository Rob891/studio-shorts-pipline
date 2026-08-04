import { z } from "zod";

import { MAX_FILES_PER_UPLOAD, projectIdSchema } from "@/lib/media/clip-validation";
import { saveUploadedFiles } from "@/lib/media/clip-storage";
import { mediaErrorResponse } from "@/lib/media/route-utils";

export const runtime = "nodejs";
const activeProjects = new Set<string>();
const optionalFieldsSchema = z.object({ defaultNotes: z.string().max(500).default(""), defaultSceneId: z.string().trim().min(1).max(100).nullable().default(null) });

export async function POST(request: Request) {
  let form: FormData;
  try { form = await request.formData(); } catch { return Response.json({ error: { code: "INVALID_FORM", message: "The upload must use valid multipart form data." } }, { status: 400 }); }
  const parsedProject = projectIdSchema.safeParse(form.get("projectId"));
  if (!parsedProject.success) return Response.json({ error: { code: "INVALID_PROJECT", message: "The project ID is invalid." } }, { status: 422 });
  const fields = optionalFieldsSchema.safeParse({ defaultNotes: form.get("defaultNotes") || "", defaultSceneId: form.get("defaultSceneId") || null });
  if (!fields.success) return Response.json({ error: { code: "INVALID_REQUEST", message: fields.error.issues[0]?.message ?? "The upload options are invalid." } }, { status: 422 });
  const files = [...form.getAll("files"), ...form.getAll("files[]")].filter((value): value is File => value instanceof File);
  if (!files.length) return Response.json({ error: { code: "NO_FILES", message: "Choose at least one video file." } }, { status: 422 });
  if (files.length > MAX_FILES_PER_UPLOAD) return Response.json({ error: { code: "TOO_MANY_FILES", message: "Upload no more than 20 files in one batch." } }, { status: 413 });
  if (activeProjects.has(parsedProject.data)) return Response.json({ error: { code: "DUPLICATE_UPLOAD", message: "An upload is already running for this project." } }, { status: 409 });
  activeProjects.add(parsedProject.data);
  try { return Response.json(await saveUploadedFiles(parsedProject.data, files, fields.data.defaultNotes, fields.data.defaultSceneId)); }
  catch (error) { return mediaErrorResponse(error); }
  finally { activeProjects.delete(parsedProject.data); }
}
