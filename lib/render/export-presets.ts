import { exportPresetSchema, type ExportPreset, type ExportPresetId } from "@/lib/schemas/project-management";

export const EXPORT_PRESETS: Record<ExportPresetId, ExportPreset> = {
  draft: exportPresetSchema.parse({ id: "draft", label: "Draft", width: 540, height: 960, fps: 24, videoCodec: "h264", audioCodec: "aac", qualityMode: "fast", description: "Fast local preview render" }),
  standard: exportPresetSchema.parse({ id: "standard", label: "Standard", width: 1080, height: 1920, fps: 30, videoCodec: "h264", audioCodec: "aac", qualityMode: "balanced", description: "Recommended for most Shorts and Reels" }),
  "high-quality": exportPresetSchema.parse({ id: "high-quality", label: "High Quality", width: 1080, height: 1920, fps: 30, videoCodec: "h264", audioCodec: "aac", qualityMode: "high", description: "Higher quality with longer render time" }),
};
export function getExportPreset(id: ExportPresetId) { return EXPORT_PRESETS[id]; }
export const presetCrf = { fast: 26, balanced: 20, high: 16 } as const;
export const presetX264 = { fast: "veryfast", balanced: "medium", high: "slow" } as const;
