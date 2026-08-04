import { z } from "zod";

import { discoverStoriesWithFallback } from "@/lib/ai/get-story-provider";
import { famousPersonSchema } from "@/lib/schemas/famous-person";
import { storyDiscoveryResponseSchema } from "@/lib/schemas/story-discovery";

const requestSchema = z.object({ projectPrompt: z.string().trim().min(1).max(300), person: famousPersonSchema, excludeIds: z.array(z.string().min(1)).max(100).default([]) });
type ErrorBody = { error: { code: string; message: string } };
const errorResponse = (status: number, code: string, message: string) => Response.json({ error: { code, message } } satisfies ErrorBody, { status });

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return errorResponse(400, "INVALID_JSON", "The request body must be valid JSON."); }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return errorResponse(422, "INVALID_REQUEST", parsed.error.issues[0]?.message ?? "The request is invalid.");
  try {
    const result = await discoverStoriesWithFallback(parsed.data);
    const validated = storyDiscoveryResponseSchema.safeParse(result);
    if (!validated.success) return errorResponse(502, "INVALID_PROVIDER_RESPONSE", "Story ideas could not be validated. Please try again.");
    return Response.json(validated.data);
  } catch {
    return errorResponse(500, "DISCOVERY_FAILED", "We couldn’t generate story ideas right now. Please try again.");
  }
}
