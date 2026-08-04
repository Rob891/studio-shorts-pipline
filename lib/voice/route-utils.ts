import { VoiceServiceError } from "@/lib/voice/voice-errors";

export function voiceErrorResponse(error: unknown) {
  if (error instanceof VoiceServiceError) {
    const statuses = { UNAVAILABLE: 503, TIMEOUT: 504, INVALID_REQUEST: 422, INVALID_RESPONSE: 502, NOT_FOUND: 404, GENERATION_FAILED: 502, DELETE_FAILED: 502 } as const;
    return Response.json({ error: { code: error.code, message: error.message } }, { status: statuses[error.code] });
  }
  return Response.json({ error: { code: "VOICE_SERVICE_ERROR", message: "The local voice service could not complete the request." } }, { status: 500 });
}
