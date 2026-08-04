import { MediaError } from "@/lib/media/media-errors";

export function mediaErrorResponse(error: unknown) {
  if (error instanceof MediaError) {
    const status = { INVALID_REQUEST: 422, NOT_FOUND: 404, LIMIT: 413, STORAGE: 500, CONFLICT: 409 }[error.code];
    return Response.json({ error: { code: error.code, message: error.message } }, { status });
  }
  return Response.json({ error: { code: "MEDIA_ERROR", message: "The local media operation could not be completed." } }, { status: 500 });
}
