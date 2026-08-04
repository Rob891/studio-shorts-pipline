export class MediaError extends Error {
  constructor(message: string, public readonly code: "INVALID_REQUEST" | "NOT_FOUND" | "LIMIT" | "STORAGE" | "CONFLICT") { super(message); }
}
