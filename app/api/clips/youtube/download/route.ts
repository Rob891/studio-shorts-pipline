import { execFile } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { z } from "zod";

import { saveDownloadedYouTubeFile } from "@/lib/media/clip-storage";
import { projectIdSchema } from "@/lib/media/clip-validation";
import { getStandardLicensedYouTubeVideo } from "@/lib/youtube/youtube-discovery";

export const runtime = "nodejs";
export const maxDuration = 300;
const run = promisify(execFile);
const activeProjects = new Set<string>();
const requestSchema = z.object({ projectId: projectIdSchema, videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/), rightsConfirmed: z.literal(true) });

export async function POST(request: Request) {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: { message: "Confirm reuse rights before downloading this video." } }, { status: 422 });
  if (activeProjects.has(parsed.data.projectId)) return Response.json({ error: { message: "A YouTube download is already running for this project." } }, { status: 409 });
  activeProjects.add(parsed.data.projectId);
  const directory = await mkdtemp(join(tmpdir(), "viral-story-youtube-"));
  try {
    const video = await getStandardLicensedYouTubeVideo(parsed.data.videoId);
    if (!video) return Response.json({ error: { message: "This video is not public, embeddable, and using YouTube’s standard license." } }, { status: 422 });
    const executable = process.env.YT_DLP_PATH || join(process.cwd(), "voice-service", ".venv", "bin", "yt-dlp");
    await run(executable, ["--no-playlist", "--no-warnings", "--max-filesize", "250M", "--match-filter", "duration <= 900", "--merge-output-format", "mp4", "-f", "bv*[vcodec^=avc1][ext=mp4][height<=1080]+ba[acodec^=mp4a]/b[vcodec^=avc1][ext=mp4][height<=1080]", "-o", join(directory, "%(id)s.%(ext)s"), video.youtubeUrl], { timeout: 240_000, maxBuffer: 2 * 1024 * 1024 });
    const files = (await readdir(directory)).filter((filename) => filename.endsWith(".mp4") || filename.endsWith(".webm"));
    if (files.length !== 1) throw new Error("The downloader did not produce one supported video file.");
    return Response.json(await saveDownloadedYouTubeFile(parsed.data.projectId, join(directory, files[0]), video));
  } catch (error) {
    const message = error instanceof Error && error.message.includes("YOUTUBE_API_KEY") ? error.message : error instanceof Error && "code" in error && error.code === "ENOENT" ? "The local YouTube downloader is not installed." : "The YouTube video could not be downloaded.";
    return Response.json({ error: { message } }, { status: message.includes("YOUTUBE_API_KEY") ? 503 : 500 });
  } finally { activeProjects.delete(parsed.data.projectId); await rm(directory, { recursive: true, force: true }); }
}
