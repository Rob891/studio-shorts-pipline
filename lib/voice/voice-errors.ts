export class VoiceServiceError extends Error {
  constructor(message: string, public readonly code: "UNAVAILABLE" | "TIMEOUT" | "INVALID_REQUEST" | "INVALID_RESPONSE" | "NOT_FOUND" | "GENERATION_FAILED" | "DELETE_FAILED") {
    super(message);
    this.name = "VoiceServiceError";
  }
}
