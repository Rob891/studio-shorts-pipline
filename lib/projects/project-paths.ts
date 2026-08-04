import "server-only";
import { resolve } from "node:path";
import { projectIdSchema } from "@/lib/media/clip-validation";
import { MEDIA_ROOT } from "@/lib/media/media-paths";

export const BACKUP_ROOT = resolve(process.cwd(), "storage", "backups");
export const TEMP_ROOT = resolve(process.cwd(), "storage", "temp");
export const VOICE_OUTPUT_ROOT = resolve(process.cwd(), "voice-service", "output");
function inside(root: string, path: string) { if (path !== root && !path.startsWith(`${root}/`)) throw new Error("Invalid project path."); return path; }
export function projectDirectory(id: string) { return inside(MEDIA_ROOT, resolve(MEDIA_ROOT, projectIdSchema.parse(id))); }
export function projectVoiceDirectory(id: string) { return inside(VOICE_OUTPUT_ROOT, resolve(VOICE_OUTPUT_ROOT, projectIdSchema.parse(id))); }
export function thumbnailDirectory(id: string) { return inside(projectDirectory(id), resolve(projectDirectory(id), "thumbnails")); }
export function thumbnailIndexPath(id: string) { return inside(thumbnailDirectory(id), resolve(thumbnailDirectory(id), "index.json")); }
export function thumbnailFilePath(id: string, filename: string) { if (!/^thumbnail-[a-f0-9]{12}\.(jpeg|webp)$/.test(filename)) throw new Error("Invalid thumbnail filename."); return inside(thumbnailDirectory(id), resolve(thumbnailDirectory(id), filename)); }
