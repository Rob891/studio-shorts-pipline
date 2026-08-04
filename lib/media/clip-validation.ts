import { extname } from "node:path";

import { z } from "zod";

import type { ProjectClip } from "@/lib/schemas/project-clip";

export const MAX_FILES_PER_UPLOAD = 20;
export const MAX_FILE_SIZE_BYTES = 250 * 1024 * 1024;
export const MAX_CLIPS_PER_PROJECT = 50;

export const projectIdSchema = z.string().regex(/^[A-Za-z0-9_-]+$/, "The project ID is invalid.");
export const clipIdSchema = z.string().uuid("The clip ID is invalid.");
export const clipFilenameSchema = z.string().regex(/^clip-[a-f0-9]{32}\.(mp4|mov|webm)$/, "The clip filename is invalid.");
export const clipUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(100).optional(),
  notes: z.string().max(500).optional(),
  assignedSceneId: z.string().trim().min(1).max(100).nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, "At least one clip change is required.");
export const reorderClipsSchema = z.object({ clipIds: z.array(clipIdSchema).min(1).max(MAX_CLIPS_PER_PROJECT) });

const formats: Record<string, ProjectClip["mimeType"]> = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm" };

export function validateUploadedFile(file: File): { extension: ProjectClip["extension"]; mimeType: ProjectClip["mimeType"] } {
  if (file.size === 0) throw new Error("This file is empty.");
  if (file.size > MAX_FILE_SIZE_BYTES) throw new Error("This file exceeds the 250 MB limit.");
  const extension = extname(file.name).slice(1).toLowerCase();
  const expectedMime = formats[extension];
  if (!expectedMime || file.type !== expectedMime) throw new Error("Only matching MP4, MOV, and WebM video files are supported.");
  return { extension: extension as ProjectClip["extension"], mimeType: expectedMime };
}
