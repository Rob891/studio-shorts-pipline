import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { File as NodeFile } from "node:buffer";
import { readFile, rm, unlink } from "node:fs/promises";
import { promisify } from "node:util";

import { famousPeopleCatalogue } from "@/lib/mock-data/famous-people";
import { deleteClip, listClips, readClipIndex, reorderClips, saveUploadedFiles, updateClip } from "@/lib/media/clip-storage";
import { inspectClip } from "@/lib/media/ffprobe";
import { MAX_FILE_SIZE_BYTES, validateUploadedFile } from "@/lib/media/clip-validation";
import { clipFilePath, projectClipsDirectory } from "@/lib/media/media-paths";
import { createProject, parseStoredProject, withClips, withSelectedPerson } from "@/lib/projects/project-state";
import { readProject, saveProject } from "@/lib/projects/project-storage";
import { projectClipSchema } from "@/lib/schemas/project-clip";

const execFileAsync = promisify(execFile);

class MemoryStorage {
  private values = new Map<string, string>();
  get length() { return this.values.size; }
  clear() { this.values.clear(); }
  getItem(key: string) { return this.values.get(key) ?? null; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) { this.values.set(key, value); }
}

async function verify() {
  const projectId = `phase4b_verify_${Date.now()}`;
  const fixturePath = `/tmp/${projectId}.mp4`;
  await rm(projectClipsDirectory(projectId), { recursive: true, force: true });
  try {
    await execFileAsync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=c=blue:s=320x240:d=0.5", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-y", fixturePath]);
    const fixture = await readFile(fixturePath);
    const validOne = new NodeFile([fixture], "first-clip.mp4", { type: "video/mp4" }) as unknown as File;
    const validTwo = new NodeFile([fixture], "second-clip.mp4", { type: "video/mp4" }) as unknown as File;
    const invalid = new NodeFile(["not video"], "notes.txt", { type: "text/plain" }) as unknown as File;

    assert.throws(() => validateUploadedFile({ name: "huge.mp4", type: "video/mp4", size: MAX_FILE_SIZE_BYTES + 1 } as File), /250 MB/);
    const batch = await saveUploadedFiles(projectId, [validOne, invalid, validTwo], "Initial note", null);
    assert.equal(batch.results.length, 3);
    assert.equal(batch.results.filter((result) => result.success).length, 2, "valid files should survive a partial batch failure");
    assert.equal(batch.results.find((result) => result.originalFilename === "notes.txt")?.success, false);
    assert.equal(batch.ffprobeAvailable, true);

    let clips = await readClipIndex(projectId);
    assert.equal(clips.length, 2); clips.forEach((clip) => projectClipSchema.parse(clip));
    assert.ok(clips[0].durationSeconds && clips[0].durationSeconds > 0);
    assert.deepEqual([clips[0].width, clips[0].height, clips[0].hasAudio], [320, 240, true]);

    const updated = await updateClip(projectId, clips[0].id, { displayName: "Opening shot", notes: "Use under the hook.", assignedSceneId: "scene-hook" });
    assert.deepEqual([updated.displayName, updated.notes, updated.assignedSceneId], ["Opening shot", "Use under the hook.", "scene-hook"]);
    clips = await reorderClips(projectId, [clips[1].id, clips[0].id]); assert.equal(clips[0].originalFilename, "second-clip.mp4"); assert.deepEqual(clips.map((clip) => clip.order), [1, 2]);

    const listed = await listClips(projectId); assert.ok(listed.clips.every((clip) => clip.fileExists));
    const removed = await deleteClip(projectId, clips[0].id); assert.equal(removed.deleted, true);
    const remaining = (await readClipIndex(projectId))[0]; await unlink(clipFilePath(projectId, remaining.filename));
    assert.equal((await listClips(projectId)).clips[0].fileExists, false);
    const missingRemoval = await deleteClip(projectId, remaining.id); assert.deepEqual([missingRemoval.deleted, missingRemoval.missing], [false, true]);
    assert.equal((await readClipIndex(projectId)).length, 0);

    const previousPath = process.env.PATH; process.env.PATH = "";
    const unavailable = await inspectClip(fixturePath); process.env.PATH = previousPath;
    assert.equal(unavailable.available, false); assert.equal(unavailable.metadata.durationSeconds, null);

    const now = new Date().toISOString();
    const legacy = parseStoredProject({ id: "legacy", originalPrompt: "Legacy", status: "created", currentStep: 1, createdAt: now, updatedAt: now }, "legacy");
    assert.ok(legacy); assert.deepEqual(legacy.clips, []); assert.equal(legacy.clipsUpdatedAt, null);
    const clip = projectClipSchema.parse({ ...updated, order: 1 });
    let project = withClips(createProject(projectId, "State test"), [clip]); project = withSelectedPerson(project, famousPeopleCatalogue[0]);
    assert.equal(project.clips.length, 1, "upstream changes must preserve clip metadata");
    Object.defineProperty(globalThis, "window", { value: { localStorage: new MemoryStorage() }, configurable: true });
    saveProject(project); assert.deepEqual(readProject(projectId)?.clips, [clip], "clip metadata must survive a browser-storage reload");

    console.log("Phase 4B verification passed: limits, partial upload, ffprobe, indexing, edits, assignment, reorder, missing files, deletion, and migration.");
  } finally {
    await rm(projectClipsDirectory(projectId), { recursive: true, force: true });
    await rm(fixturePath, { force: true });
  }
}

void verify();
