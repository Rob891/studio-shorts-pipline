import { resolve } from "node:path";

import { clipFilenameSchema, projectIdSchema } from "@/lib/media/clip-validation";

export const MEDIA_ROOT = resolve(process.cwd(), "storage", "projects");

function insideRoot(path: string, root = MEDIA_ROOT) {
  if (path !== root && !path.startsWith(`${root}/`)) throw new Error("Invalid media path.");
  return path;
}

export function projectClipsDirectory(projectId: string) {
  const safeId = projectIdSchema.parse(projectId);
  return insideRoot(resolve(MEDIA_ROOT, safeId, "clips"));
}

export function clipIndexPath(projectId: string) { return insideRoot(resolve(projectClipsDirectory(projectId), "index.json")); }
export function clipFilePath(projectId: string, filename: string) {
  const safeFilename = clipFilenameSchema.parse(filename);
  return insideRoot(resolve(projectClipsDirectory(projectId), safeFilename));
}
