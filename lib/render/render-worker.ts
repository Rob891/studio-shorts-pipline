import "server-only";
import { resolve } from "node:path";
import { bundle } from "@remotion/bundler";
import { ensureBrowser, renderMedia, selectComposition } from "@remotion/renderer";
import type { CancelSignal } from "@remotion/renderer";
import { renderOutputPath } from "@/lib/render/render-paths";
import { validateRenderedMp4 } from "@/lib/render/render-validation";
import { RenderError } from "@/lib/render/render-errors";
import type { RenderJob } from "@/lib/schemas/render-job";
import type { RenderCompositionProps } from "@/lib/schemas/render-composition-props";
import { presetX264 } from "@/lib/render/export-presets";

let bundlePromise: Promise<string> | null = null;
export async function getRemotionBundle(onProgress: (progress: number) => void = () => undefined) { bundlePromise ??= bundle({ entryPoint: resolve(process.cwd(), "remotion", "index.tsx"), onProgress, enableCaching: true, webpackOverride: (configuration) => ({ ...configuration, resolve: { ...configuration.resolve, alias: { ...configuration.resolve?.alias, "@": process.cwd() } } }) }); return bundlePromise; }

export async function executeRender(job: RenderJob, mediaBaseUrl: string, cancelSignal: CancelSignal, onProgress: (stage: RenderJob["status"], progress: number | null, message: string) => void) {
  onProgress("preparing", null, "Preparing Remotion composition…");
  await ensureBrowser({ chromeMode: "headless-shell", logLevel: "warn", onBrowserDownload: () => ({ version: null, onProgress: ({ percent }) => onProgress("preparing", percent / 100, "Downloading the compatible rendering browser…") }) });
  const serveUrl = await getRemotionBundle((progress) => onProgress("preparing", Math.min(1, Math.max(0, progress > 1 ? progress / 100 : progress)), "Bundling the shared composition…"));
  const inputProps: RenderCompositionProps = { timeline: job.snapshot.timeline, projectClips: job.snapshot.projectClips, narrationUrl: job.snapshot.narration.audioUrl, mediaBaseUrl };
  const selected = await selectComposition({ serveUrl, id: "ViralStoryFinal", inputProps, chromeMode: "headless-shell", logLevel: "warn" }); const settings = job.snapshot.renderSettings; const composition = { ...selected, width: settings.width, height: settings.height, fps: settings.fps, durationInFrames: Math.ceil(job.durationSeconds * settings.fps) };
  const output = renderOutputPath(job.projectId, job.filename!);
  try {
    await renderMedia({ composition, serveUrl, inputProps, codec: "h264", audioCodec: "aac", pixelFormat: "yuv420p", outputLocation: output, overwrite: false, crf: settings.crf, audioBitrate: "192k", sampleRate: 48000, x264Preset: presetX264[settings.qualityMode], enforceAudioTrack: true, cancelSignal, chromeMode: "headless-shell", logLevel: "warn", concurrency: 2, onProgress: ({ progress, stitchStage }) => onProgress(stitchStage === "encoding" || stitchStage === "muxing" ? "encoding" : "rendering", progress, stitchStage === "muxing" ? "Finalizing MP4…" : stitchStage === "encoding" ? "Encoding H.264/AAC…" : "Rendering frames…") });
    onProgress("finalizing", null, "Validating the completed MP4…"); return await validateRenderedMp4(output, job.durationSeconds, settings);
  } catch (error) { if (error instanceof RenderError) throw error; throw new RenderError("Remotion could not complete the local MP4 render.", "RENDER_FAILED"); }
}
