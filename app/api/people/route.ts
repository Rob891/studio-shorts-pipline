import { z } from "zod";

import { discoverPeopleWithFallback } from "@/lib/ai/get-people-provider";
import { peopleDiscoveryResponseSchema } from "@/lib/schemas/people-discovery";

const requestSchema = z.object({
  prompt: z.string().trim().min(1, "A project prompt is required.").max(300, "The prompt must be 300 characters or fewer."),
  excludeIds: z.array(z.string().min(1)).max(100).default([]),
});

type ErrorResponse = { error: { code: string; message: string } };

function errorResponse(status: number, code: string, message: string) {
  const body: ErrorResponse = { error: { code, message } };
  return Response.json(body, { status });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "The request body must be valid JSON.");
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(422, "INVALID_REQUEST", parsed.error.issues[0]?.message ?? "The request is invalid.");
  }

  try {
    const result = await discoverPeopleWithFallback(parsed.data);
    const validated = peopleDiscoveryResponseSchema.safeParse(result);
    if (!validated.success) return errorResponse(502, "INVALID_PROVIDER_RESPONSE", "Demo results could not be validated. Please try again.");
    return Response.json(validated.data);
  } catch {
    return errorResponse(500, "DISCOVERY_FAILED", "We couldn’t generate people right now. Please try again.");
  }
}
