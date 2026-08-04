import { z } from "zod";
const assetSchema = z.object({ archivePath: z.string().regex(/^assets\/(clips|narration|thumbnails|renders)\/[A-Za-z0-9_.-]+$/), category: z.enum(["clips", "narration", "thumbnails", "renders"]), filename: z.string().regex(/^[A-Za-z0-9_.-]+$/), bytes: z.number().int().nonnegative() });
export const backupManifestSchema = z.object({ format: z.literal("viral-story-studio-project"), version: z.literal(1), exportedAt: z.string().datetime(), appVersion: z.string(), originalProjectId: z.string().regex(/^[A-Za-z0-9_-]+$/), project: z.unknown(), assets: z.array(assetSchema).max(1000), includesRenders: z.boolean() });
export type BackupManifest = z.infer<typeof backupManifestSchema>;
export const MAX_BACKUP_BYTES = 1024 * 1024 * 1024; export const MAX_BACKUP_ENTRIES = 1000; export const MAX_UNCOMPRESSED_BYTES = 3 * 1024 * 1024 * 1024; export const MAX_BACKUP_PATH = 240;
