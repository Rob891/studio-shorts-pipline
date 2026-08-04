import { z } from "zod";

export const youtubePrivacySchema = z.enum(["private", "unlisted", "public"]);
export const youtubeCategoryIds = ["1", "2", "10", "15", "17", "19", "20", "22", "23", "24", "25", "26", "27", "28"] as const;

export const youtubePublishMetadataSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(100),
  description: z.string().max(5000).default(""),
  privacyStatus: youtubePrivacySchema.default("private"),
  madeForKids: z.boolean().default(false),
  categoryId: z.enum(youtubeCategoryIds).default("22"),
  tags: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
  publishAt: z.string().datetime().nullable().default(null),
}).superRefine((value, ctx) => {
  const tagCharacters = value.tags.reduce((sum, tag) => sum + tag.length, 0);
  if (tagCharacters > 500) ctx.addIssue({ code: "custom", path: ["tags"], message: "Tags may use at most 500 characters total." });
  if (value.publishAt && value.privacyStatus !== "private") ctx.addIssue({ code: "custom", path: ["publishAt"], message: "Scheduled videos must remain private until their publish time." });
  if (value.publishAt && Date.parse(value.publishAt) <= Date.now() + 60_000) ctx.addIssue({ code: "custom", path: ["publishAt"], message: "Schedule at least one minute in the future." });
});

export const youtubeChannelSchema = z.object({ id: z.string().min(1), name: z.string().min(1), thumbnailUrl: z.string().url().nullable() });
export const thumbnailUploadStatuses = ["not-requested", "pending", "uploaded", "failed"] as const;
export const youtubeUploadStatuses = ["queued", "authenticating", "uploading", "processing", "completed", "failed", "cancelled"] as const;

export const youtubeUploadJobSchema = z.object({
  id: z.string().uuid(), projectId: z.string().regex(/^[A-Za-z0-9_-]+$/), renderId: z.string().uuid(),
  status: z.enum(youtubeUploadStatuses), progress: z.number().min(0).max(1).nullable(), uploadedBytes: z.number().int().nonnegative(), totalBytes: z.number().int().positive(),
  videoId: z.string().min(1).nullable(), youtubeUrl: z.string().url().nullable(), title: z.string().min(1).max(100), privacyStatus: youtubePrivacySchema,
  madeForKids: z.boolean(), startedAt: z.string().datetime(), updatedAt: z.string().datetime(), completedAt: z.string().datetime().nullable(),
  cancelledAt: z.string().datetime().nullable(), errorCode: z.string().nullable(), errorMessage: z.string().nullable(), retryable: z.boolean(),
  thumbnailStatus: z.enum(thumbnailUploadStatuses), thumbnailError: z.string().nullable(),
  snapshot: z.object({
    metadata: youtubePublishMetadataSchema, renderFilename: z.string().endsWith(".mp4"), renderFileSizeBytes: z.number().int().positive(),
    renderDurationSeconds: z.number().positive(), renderWidth: z.number().int().positive(), renderHeight: z.number().int().positive(),
    renderTimelineId: z.string().uuid(), channelId: z.string().min(1), channelName: z.string().min(1), useProjectThumbnail: z.boolean(), createdAt: z.string().datetime(),
  }),
});

export const startYoutubeUploadSchema = z.object({
  projectId: z.string().regex(/^[A-Za-z0-9_-]+$/), renderId: z.string().uuid(), metadata: youtubePublishMetadataSchema, useProjectThumbnail: z.boolean().default(false),
});
export const uploadActionSchema = z.object({ uploadId: z.string().uuid() });

export type YouTubePublishMetadata = z.infer<typeof youtubePublishMetadataSchema>;
export type YouTubeChannel = z.infer<typeof youtubeChannelSchema>;
export type YouTubeUploadJob = z.infer<typeof youtubeUploadJobSchema>;
