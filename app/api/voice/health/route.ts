import { kokoroClient } from "@/lib/voice/kokoro-client";
import { voiceErrorResponse } from "@/lib/voice/route-utils";

export async function GET() {
  try { return Response.json(await kokoroClient.health()); }
  catch (error) { return voiceErrorResponse(error); }
}
