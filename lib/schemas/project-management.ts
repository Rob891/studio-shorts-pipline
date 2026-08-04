import { z } from "zod";

export const projectNameSchema = z.string().trim().min(1, "Project name is required.").max(100, "Project name must be 100 characters or fewer.");
export const exportPresetIds = ["draft", "standard", "high-quality"] as const;
export const qualityModes = ["fast", "balanced", "high"] as const;
export const exportPresetSchema = z.object({ id: z.enum(exportPresetIds), label: z.string(), width: z.number().int().min(360).max(2160), height: z.number().int().min(640).max(3840), fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]), videoCodec: z.literal("h264"), audioCodec: z.literal("aac"), qualityMode: z.enum(qualityModes), description: z.string() });
export const projectThumbnailSchema = z.object({ id: z.string().uuid(), projectId: z.string().regex(/^[A-Za-z0-9_-]+$/), timelineId: z.string().uuid().nullable(), timelineUpdatedAt: z.string().datetime().nullable().default(null), filename: z.string().regex(/^thumbnail-[a-f0-9]{12}\.(jpeg|webp)$/), width: z.number().int().positive(), height: z.number().int().positive(), format: z.enum(["jpeg", "webp"]), frame: z.number().int().nonnegative().nullable(), generatedAt: z.string().datetime(), source: z.enum(["timeline", "render", "placeholder"]) });
export const projectStorageUsageSchema = z.object({ projectId: z.string().regex(/^[A-Za-z0-9_-]+$/), clipsBytes: z.number().int().nonnegative(), narrationBytes: z.number().int().nonnegative(), thumbnailsBytes: z.number().int().nonnegative(), rendersBytes: z.number().int().nonnegative(), temporaryBytes: z.number().int().nonnegative(), metadataBytes: z.number().int().nonnegative(), otherBytes: z.number().int().nonnegative(), totalBytes: z.number().int().nonnegative(), scannedAt: z.string().datetime() });
export type ExportPreset = z.infer<typeof exportPresetSchema>;
export type ExportPresetId = (typeof exportPresetIds)[number];
export type QualityMode = (typeof qualityModes)[number];
export type ProjectThumbnail = z.infer<typeof projectThumbnailSchema>;
export type ProjectStorageUsage = z.infer<typeof projectStorageUsageSchema>;
