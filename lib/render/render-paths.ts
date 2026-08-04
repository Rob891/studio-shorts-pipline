import "server-only";
import { resolve } from "node:path";
import { projectIdSchema } from "@/lib/media/clip-validation";
import { projectClipsDirectory } from "@/lib/media/media-paths";

export function rendersDirectory(projectId: string) { projectIdSchema.parse(projectId); const projectRoot = resolve(projectClipsDirectory(projectId), ".."); const directory = resolve(projectRoot, "renders"); if (!directory.startsWith(`${projectRoot}/`)) throw new Error("Invalid render directory."); return directory; }
export function renderIndexPath(projectId: string) { return resolve(rendersDirectory(projectId), "index.json"); }
export function renderOutputPath(projectId: string, filename: string) { if (!/^[A-Za-z0-9_-]+-\d{8}-\d{6}(?:-\d+)?\.mp4$/.test(filename)) throw new Error("Invalid render filename."); const path = resolve(rendersDirectory(projectId), filename); if (!path.startsWith(`${rendersDirectory(projectId)}/`)) throw new Error("Invalid render path."); return path; }
export function narrationFilePath(projectId: string, filename: string) { projectIdSchema.parse(projectId); if (!/^narration-[a-f0-9]{12}\.wav$/.test(filename)) throw new Error("Invalid narration filename."); const root = resolve(process.cwd(), "voice-service", "output"); const path = resolve(root, projectId, filename); if (!path.startsWith(`${root}/`)) throw new Error("Invalid narration path."); return path; }
