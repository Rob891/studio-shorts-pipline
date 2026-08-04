import { z } from "zod";

import { searchYouTubeVideos } from "@/lib/youtube/youtube-discovery";

export const runtime = "nodejs";
const querySchema = z.string().trim().min(2).max(120);

export async function GET(request: Request) {
  const query = querySchema.safeParse(new URL(request.url).searchParams.get("q"));
  if (!query.success) return Response.json({ error: { message: "Enter at least two characters to search YouTube." } }, { status: 422 });
  try { return Response.json({ videos: await searchYouTubeVideos(query.data), query: query.data }); }
  catch (error) { const missing = error instanceof Error && "code" in error && error.code === "ENOENT"; return Response.json({ error: { message: missing ? "The local YouTube search tool is not installed." : "YouTube search could not be completed." } }, { status: 502 }); }
}
