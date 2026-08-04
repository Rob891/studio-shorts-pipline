import { z } from "zod";

import { kokoroClient } from "@/lib/voice/kokoro-client";
import { voiceErrorResponse } from "@/lib/voice/route-utils";

const deleteSchema = z.object({ projectId: z.string().regex(/^[A-Za-z0-9_-]+$/), filename: z.string().regex(/^narration-[a-f0-9]{12}\.wav$/) });

export async function DELETE(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: { code: "INVALID_JSON", message: "The request body must be valid JSON." } }, { status: 400 }); }
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: { code: "INVALID_REQUEST", message: "The narration file reference is invalid." } }, { status: 422 });
  try { return Response.json(await kokoroClient.delete(parsed.data.projectId, parsed.data.filename)); }
  catch (error) { return voiceErrorResponse(error); }
}
