import { parseStoredProject } from "@/lib/projects/project-state";
import type { ViralStoryProject } from "@/types/project";

const keyFor = (projectId: string) => `viral-story-studio:project:${projectId}`;
const legacyKeyFor = (projectId: string) => `viral-story-studio:${projectId}`;
const prefix = "viral-story-studio:project:";

function storageAvailable() {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

export function readProject(projectId: string): ViralStoryProject | null {
  if (!storageAvailable()) return null;
  const key = keyFor(projectId);
  const raw = window.localStorage.getItem(key) ?? window.localStorage.getItem(legacyKeyFor(projectId));
  if (!raw) return null;

  try {
    const project = parseStoredProject(JSON.parse(raw), projectId);
    if (!project) {
      window.localStorage.removeItem(key);
      return null;
    }
    saveProject(project);
    window.localStorage.removeItem(legacyKeyFor(projectId));
    return project;
  } catch {
    window.localStorage.removeItem(key);
    window.localStorage.removeItem(legacyKeyFor(projectId));
    return null;
  }
}

export function saveProject(project: ViralStoryProject): void {
  if (!storageAvailable()) return;
  window.localStorage.setItem(keyFor(project.id), JSON.stringify(project));
}

export function updateProject(projectId: string, updates: Partial<ViralStoryProject>): ViralStoryProject | null {
  const current = readProject(projectId);
  if (!current) return null;
  const updated = parseStoredProject({ ...current, ...updates, id: current.id, updatedAt: new Date().toISOString() }, projectId);
  if (!updated) return null;
  saveProject(updated);
  return updated;
}

export function clearInvalidProject(projectId: string): void {
  if (!storageAvailable()) return;
  window.localStorage.removeItem(keyFor(projectId));
  window.localStorage.removeItem(legacyKeyFor(projectId));
}

export function listProjects(): ViralStoryProject[] {
  if (!storageAvailable()) return [];
  const projects: ViralStoryProject[] = [];
  for (let index = 0; index < window.localStorage.length; index++) {
    const key = window.localStorage.key(index);
    if (!key?.startsWith(prefix)) continue;
    const id = key.slice(prefix.length); const project = readProject(id); if (project) projects.push(project);
  }
  return projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function deleteProjectFromBrowser(projectId: string) { clearInvalidProject(projectId); }
