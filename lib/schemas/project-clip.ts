import { z } from "zod";

export const supportedClipMimeTypes = ["video/mp4", "video/quicktime", "video/webm"] as const;
export const supportedClipExtensions = ["mp4", "mov", "webm"] as const;

export const projectClipSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().regex(/^[A-Za-z0-9_-]+$/),
  originalFilename: z.string().min(1).max(255),
  filename: z.string().regex(/^clip-[a-f0-9]{32}\.(mp4|mov|webm)$/),
  displayName: z.string().trim().min(1).max(100),
  mimeType: z.enum(supportedClipMimeTypes),
  extension: z.enum(supportedClipExtensions),
  fileSizeBytes: z.number().int().positive().max(250 * 1024 * 1024),
  durationSeconds: z.number().nonnegative().nullable(),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
  aspectRatio: z.number().positive().nullable(),
  frameRate: z.number().positive().nullable(),
  hasAudio: z.boolean().nullable(),
  order: z.number().int().min(1),
  notes: z.string().max(500),
  assignedSceneId: z.string().min(1).max(100).nullable(),
  source: z.enum(["upload", "youtube"]),
  sourceUrl: z.string().url().optional(),
  sourceTitle: z.string().max(200).optional(),
  sourceCreator: z.string().max(200).optional(),
  sourceLicense: z.enum(["creativeCommon", "youtube"]).optional(),
  uploadedAt: z.string().datetime(),
});

export const clipWithFileStatusSchema = projectClipSchema.extend({ fileExists: z.boolean() });
export const clipListResponseSchema = z.object({
  clips: z.array(clipWithFileStatusSchema),
  ffprobeAvailable: z.boolean(),
  warning: z.string().optional(),
});
export const clipUploadResultSchema = z.object({
  originalFilename: z.string(), success: z.boolean(), clip: projectClipSchema.optional(), error: z.string().optional(),
});
export const clipUploadResponseSchema = z.object({ results: z.array(clipUploadResultSchema), ffprobeAvailable: z.boolean() });

export type ProjectClip = z.infer<typeof projectClipSchema>;
export type ClipWithFileStatus = z.infer<typeof clipWithFileStatusSchema>;
export type ClipUploadResult = z.infer<typeof clipUploadResultSchema>;
