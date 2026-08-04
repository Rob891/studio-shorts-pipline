import { z } from "zod";

import { generateDraftTimeline } from "@/lib/timeline/generate-draft-timeline";
import { generatedNarrationSchema } from "@/lib/schemas/generated-narration";
import { generatedScriptSchema } from "@/lib/schemas/generated-script";
import { projectClipSchema } from "@/lib/schemas/project-clip";

const requestSchema = z.object({ projectId: z.string().regex(/^[A-Za-z0-9_-]+$/), script: generatedScriptSchema, narration: generatedNarrationSchema, clips: z.array(projectClipSchema).min(1).max(50) });
let generating = false;
export async function POST(request: Request) {
  if (generating) return Response.json({ error: { code: "DUPLICATE_GENERATION", message: "A timeline is already being generated." } }, { status: 409 });
  let body: unknown; try { body = await request.json(); } catch { return Response.json({ error: { code: "INVALID_JSON", message: "The request body must be valid JSON." } }, { status: 400 }); }
  const parsed = requestSchema.safeParse(body); if (!parsed.success) return Response.json({ error: { code: "INVALID_REQUEST", message: parsed.error.issues[0]?.message ?? "The timeline request is invalid." } }, { status: 422 });
  if (parsed.data.script.id !== parsed.data.narration.scriptId || parsed.data.script.fullNarration !== parsed.data.narration.scriptSnapshot) return Response.json({ error: { code: "OUTDATED_NARRATION", message: "Regenerate narration from the current saved script first." } }, { status: 409 });
  generating = true; try { return Response.json({ timeline: generateDraftTimeline(parsed.data) }); } catch { return Response.json({ error: { code: "GENERATION_FAILED", message: "The draft timeline could not be generated." } }, { status: 500 }); } finally { generating = false; }
}
