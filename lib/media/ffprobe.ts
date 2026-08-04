import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

type ProbeOutput = { format?: { duration?: string }; streams?: Array<{ codec_type?: string; codec_name?: string; width?: number; height?: number; avg_frame_rate?: string; r_frame_rate?: string }> };
export type ClipInspection = { durationSeconds: number | null; width: number | null; height: number | null; aspectRatio: number | null; frameRate: number | null; hasAudio: boolean | null };

function positive(value: unknown) { const number = Number(value); return Number.isFinite(number) && number >= 0 ? number : null; }
function rate(value?: string) {
  if (!value) return null;
  const [rawNumerator, rawDenominator] = value.split("/");
  const numerator = Number(rawNumerator); const denominator = Number(rawDenominator ?? "1");
  return denominator && Number.isFinite(numerator / denominator) && numerator / denominator > 0 ? numerator / denominator : null;
}

export async function isFfprobeAvailable() {
  try { await execFileAsync("ffprobe", ["-version"], { timeout: 3_000 }); return true; } catch { return false; }
}

export async function inspectClip(path: string): Promise<{ metadata: ClipInspection; available: boolean }> {
  const empty: ClipInspection = { durationSeconds: null, width: null, height: null, aspectRatio: null, frameRate: null, hasAudio: null };
  try {
    const { stdout } = await execFileAsync("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height,avg_frame_rate,r_frame_rate", "-of", "json", path], { timeout: 20_000, maxBuffer: 1024 * 1024 });
    const output = JSON.parse(stdout) as ProbeOutput;
    const video = output.streams?.find((stream) => stream.codec_type === "video");
    const width = positive(video?.width);
    const height = positive(video?.height);
    return { available: true, metadata: { durationSeconds: positive(output.format?.duration), width, height, aspectRatio: width && height ? width / height : null, frameRate: rate(video?.avg_frame_rate) ?? rate(video?.r_frame_rate), hasAudio: Boolean(output.streams?.some((stream) => stream.codec_type === "audio")) } };
  } catch (error) {
    const unavailable = error instanceof Error && "code" in error && error.code === "ENOENT";
    return { available: !unavailable, metadata: empty };
  }
}

export async function inspectBrowserCodecs(path: string) {
  try {
    const { stdout } = await execFileAsync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name", "-of", "json", path], { timeout: 20_000, maxBuffer: 1024 * 1024 });
    const output = JSON.parse(stdout) as ProbeOutput;
    return { video: output.streams?.find((stream) => stream.codec_type === "video")?.codec_name ?? null, audio: output.streams?.filter((stream) => stream.codec_type === "audio").map((stream) => stream.codec_name ?? "unknown") ?? [] };
  } catch { return { video: null, audio: [] }; }
}
