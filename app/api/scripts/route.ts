import { z } from "zod";

import { generateScriptWithFallback } from "@/lib/ai/get-script-provider";
import { famousPersonSchema } from "@/lib/schemas/famous-person";
import { generatedScriptSchema, scriptInstructions, scriptTones } from "@/lib/schemas/generated-script";
import { storyIdeaSchema } from "@/lib/schemas/story-idea";

const requestSchema = z.object({
  person: famousPersonSchema,
  story: storyIdeaSchema,
  targetDurationSeconds: z.number().int().min(45).max(60).default(55),
  tone: z.enum(scriptTones).default("engaging"),
  instruction: z.enum(scriptInstructions),
  currentScript: z.string().trim().min(1).max(5000).optional(),
});

const errorResponse = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status });

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return errorResponse(400, "INVALID_JSON", "The request body must be valid JSON."); }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return errorResponse(422, "INVALID_REQUEST", parsed.error.issues[0]?.message ?? "The script request is invalid.");
  try {
    const result = await generateScriptWithFallback(parsed.data);
    const validated = generatedScriptSchema.safeParse(result);
    if (!validated.success) return errorResponse(502, "INVALID_SCRIPT", "A valid narration script could not be generated. Please retry.");
    return Response.json(validated.data);
  } catch {
    return errorResponse(500, "SCRIPT_GENERATION_FAILED", "We couldn’t generate a narration script right now. Please retry.");
  }
}
