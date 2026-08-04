import { z } from "zod";

import { kokoroClient } from "@/lib/voice/kokoro-client";
import { voiceErrorResponse } from "@/lib/voice/route-utils";

const requestSchema = z.object({
  text: z.string().trim().min(1, "A saved narration script is required.").max(5000),
  voiceId: z.string().min(1),
  speed: z.number().min(0.75).max(1.5),
  projectId: z.string().regex(/^[A-Za-z0-9_-]+$/),
  scriptId: z.string().min(1),
  scriptWordCount: z.number().int().positive(),
});

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: { code: "INVALID_JSON", message: "The request body must be valid JSON." } }, { status: 400 }); }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: { code: "INVALID_REQUEST", message: parsed.error.issues[0]?.message ?? "The narration request is invalid." } }, { status: 422 });
  try { return Response.json(await kokoroClient.generate(parsed.data)); }
  catch (error) { return voiceErrorResponse(error); }
}
