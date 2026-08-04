export class YouTubeError extends Error {
  constructor(message: string, public readonly code: string, public readonly status = 400, public readonly retryable = false) { super(message); this.name = "YouTubeError"; }
}

export function safeYouTubeError(error: unknown) {
  if (error instanceof YouTubeError) return { status: error.status, body: { error: { code: error.code, message: error.message, retryable: error.retryable } } };
  return { status: 500, body: { error: { code: "YOUTUBE_FAILED", message: "YouTube publishing could not be completed.", retryable: true } } };
}
