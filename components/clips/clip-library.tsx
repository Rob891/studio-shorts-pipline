"use client";

import { AlertCircle, CheckCircle2, Database, HardDrive, LoaderCircle, ScanSearch } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ClipCard, type LibraryClip } from "@/components/clips/clip-card";
import { ClipUploadZone } from "@/components/clips/clip-upload-zone";
import { YouTubeClipSearch } from "@/components/clips/youtube-clip-search";
import { withClips } from "@/lib/projects/project-state";
import { saveProject } from "@/lib/projects/project-storage";
import { clipListResponseSchema, clipUploadResponseSchema, projectClipSchema } from "@/lib/schemas/project-clip";
import type { ProjectClip } from "@/lib/schemas/project-clip";
import type { ViralStoryProject } from "@/types/project";

function formatBytes(value: number) { return value < 1024 * 1024 * 1024 ? `${(value / (1024 * 1024)).toFixed(1)} MB` : `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`; }
function errorMessage(body: unknown, fallback: string) { return typeof body === "object" && body && "error" in body && typeof body.error === "object" && body.error && "message" in body.error && typeof body.error.message === "string" ? body.error.message : fallback; }

export function ClipLibrary({ project, onProjectChange }: { project: ViralStoryProject; onProjectChange: (project: ViralStoryProject) => void }) {
  const [clips, setClips] = useState<LibraryClip[]>(project.clips.map((clip) => ({ ...clip, fileExists: true, serverIndexed: false })));
  const [ffprobeAvailable, setFfprobeAvailable] = useState<boolean | null>(null); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [notice, setNotice] = useState<string | null>(null); const [results, setResults] = useState<string[]>([]); const requestActive = useRef(false);
  const [pendingRemoval, setPendingRemoval] = useState<{ clip: LibraryClip; stale: boolean } | null>(null);
  const projectRef = useRef(project);
  useEffect(() => { projectRef.current = project; }, [project]);

  const persist = useCallback((nextClips: ProjectClip[]) => { try { const current = projectRef.current; const updated = withClips(current, nextClips); if (updated === current) return; projectRef.current = updated; saveProject(updated); onProjectChange(updated); } catch { setError("Clip metadata could not be saved in this browser."); } }, [onProjectChange]);
  const refresh = useCallback(async () => {
    const current = projectRef.current;
    const response = await fetch(`/api/clips/${encodeURIComponent(current.id)}`, { cache: "no-store" }); const body: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new Error(errorMessage(body, "The local clip library could not be loaded."));
    const parsed = clipListResponseSchema.safeParse(body); if (!parsed.success) throw new Error("The clip library returned an unexpected response.");
    const indexedIds = new Set(parsed.data.clips.map((clip) => clip.id));
    const stale = current.clips.filter((clip) => !indexedIds.has(clip.id)).map((clip) => ({ ...clip, fileExists: false, serverIndexed: false }));
    const merged: LibraryClip[] = [...parsed.data.clips.map((clip) => ({ ...clip, serverIndexed: true })), ...stale];
    const metadata = merged.map((clip) => projectClipSchema.parse(clip));
    setClips(merged); setFfprobeAvailable(parsed.data.ffprobeAvailable);
    if (JSON.stringify(metadata) !== JSON.stringify(current.clips)) persist(metadata);
  }, [persist]);

  useEffect(() => { let cancelled = false; const frame = window.requestAnimationFrame(() => { void refresh().catch((caught) => { if (!cancelled) setError(caught instanceof Error ? caught.message : "The clip library could not be loaded."); }).finally(() => { if (!cancelled) setLoading(false); }); }); return () => { cancelled = true; window.cancelAnimationFrame(frame); }; }, [project.id, refresh]);

  async function upload(files: File[]) {
    if (requestActive.current) return; requestActive.current = true; setBusy(true); setError(null); setNotice(null); setResults([]);
    try { const form = new FormData(); form.set("projectId", project.id); files.forEach((file) => form.append("files[]", file)); const response = await fetch("/api/clips/upload", { method: "POST", body: form }); const body: unknown = await response.json().catch(() => null); if (!response.ok) throw new Error(errorMessage(body, "The clips could not be uploaded.")); const parsed = clipUploadResponseSchema.safeParse(body); if (!parsed.success) throw new Error("The upload returned an unexpected response."); setFfprobeAvailable(parsed.data.ffprobeAvailable); setResults(parsed.data.results.map((result) => result.success ? `${result.originalFilename}: uploaded` : `${result.originalFilename}: ${result.error ?? "failed"}`)); const successful = parsed.data.results.filter((result) => result.success).length; await refresh(); setNotice(successful ? `${successful} clip${successful === 1 ? "" : "s"} added to this project.` : null); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "The clips could not be uploaded."); }
    finally { requestActive.current = false; setBusy(false); }
  }

  async function update(clip: LibraryClip, updates: Partial<Pick<ProjectClip, "displayName" | "notes" | "assignedSceneId">>) { setBusy(true); setError(null); try { const response = await fetch(`/api/clips/${project.id}/${clip.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(updates) }); const body: unknown = await response.json().catch(() => null); if (!response.ok) throw new Error(errorMessage(body, "The clip changes could not be saved.")); await refresh(); setNotice("Clip details saved."); } catch (caught) { setError(caught instanceof Error ? caught.message : "The clip changes could not be saved."); throw caught; } finally { setBusy(false); } }
  async function move(index: number, direction: -1 | 1) { const next = [...clips]; [next[index], next[index + direction]] = [next[index + direction], next[index]]; setBusy(true); setError(null); try { const response = await fetch(`/api/clips/${project.id}/reorder`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clipIds: next.filter((clip) => clip.serverIndexed).map((clip) => clip.id) }) }); const body: unknown = await response.json().catch(() => null); if (!response.ok) throw new Error(errorMessage(body, "The clip order could not be saved.")); await refresh(); setNotice("Clip order updated."); } catch (caught) { setError(caught instanceof Error ? caught.message : "The clip order could not be saved."); } finally { setBusy(false); } }
  async function confirmRemoval() { if (!pendingRemoval) return; const { clip, stale } = pendingRemoval; if (stale) { const remaining = clips.filter((item) => item.id !== clip.id); setClips(remaining); persist(remaining.map((item) => projectClipSchema.parse(item))); setNotice("Stale clip metadata removed."); setPendingRemoval(null); return; } setBusy(true); setError(null); try { const response = await fetch(`/api/clips/${project.id}/${clip.id}`, { method: "DELETE" }); const body: unknown = await response.json().catch(() => null); if (!response.ok) throw new Error(errorMessage(body, "The clip could not be removed.")); await refresh(); setNotice("Clip removed from local storage."); setPendingRemoval(null); } catch (caught) { setError(caught instanceof Error ? caught.message : "The clip could not be removed."); } finally { setBusy(false); } }

  const summary = useMemo(() => ({ bytes: clips.reduce((sum, clip) => sum + clip.fileSizeBytes, 0), duration: clips.reduce((sum, clip) => sum + (clip.durationSeconds ?? 0), 0), assigned: clips.filter((clip) => clip.assignedSceneId).length, missingMetadata: clips.filter((clip) => clip.durationSeconds === null || clip.width === null).length, missingFiles: clips.filter((clip) => !clip.fileExists).length }), [clips]);
  return <section id="clips-stage" className="mt-10 border-t border-white/[0.07] pt-10" aria-labelledby="clips-heading"><div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">Clips stage</p><h2 id="clips-heading" className="mt-2 text-2xl font-semibold text-white">Build your local media library</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-500">Upload source footage, organize its order, and assign clips to script scenes. Automatic editing is not included yet.</p></div><span className="inline-flex items-center gap-2 self-start rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-400"><HardDrive className="size-3.5" />Local storage</span></div>
    <YouTubeClipSearch projectId={project.id} initialQuery={project.name} onImported={async () => { await refresh(); setNotice("YouTube clip added to this project."); }} />
    <div className="mt-6"><ClipUploadZone disabled={busy || clips.length >= 50} uploading={busy} onFiles={(files) => void upload(files)} /></div>
    {ffprobeAvailable === false && <div className="mt-4 flex gap-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.05] p-4 text-sm text-amber-100" role="status"><ScanSearch className="mt-0.5 size-4 shrink-0" /><p>ffprobe is unavailable. Valid videos can still be stored, but duration, resolution, frame rate, and audio details may be unknown. Install it with <code className="rounded bg-black/20 px-1">brew install ffmpeg</code>.</p></div>}
    {error && <div className="mt-4 flex gap-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.05] p-4 text-sm text-rose-100" role="alert"><AlertCircle className="mt-0.5 size-4" />{error}</div>}{notice && <p className="mt-4 flex items-center gap-2 text-sm text-emerald-300" role="status"><CheckCircle2 className="size-4" />{notice}</p>}{results.length > 0 && <ul className="mt-4 space-y-1 rounded-xl border border-white/[0.07] bg-black/10 p-4 text-xs text-zinc-400" aria-label="Upload results">{results.map((result) => <li key={result}>{result}</li>)}</ul>}
    <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6"><Summary label="Clips" value={String(clips.length)} /><Summary label="Media size" value={formatBytes(summary.bytes)} /><Summary label="Known footage" value={`${summary.duration.toFixed(1)}s`} /><Summary label="Assigned" value={String(summary.assigned)} /><Summary label="Unassigned" value={String(clips.length - summary.assigned)} /><Summary label="Missing" value={`${summary.missingFiles} files · ${summary.missingMetadata} metadata`} /></div>
    {loading ? <div className="mt-8 flex items-center gap-2 text-sm text-zinc-500" role="status"><LoaderCircle className="size-4 animate-spin" />Loading local clip library…</div> : clips.length ? <div className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{clips.map((clip, index) => <ClipCard key={clip.id} clip={clip} scenes={project.script?.scenes ?? []} first={index === 0} last={index === clips.length - 1} busy={busy} confirmingRemoval={pendingRemoval?.clip.id === clip.id} onMove={(direction) => void move(index, direction)} onUpdate={(updates) => update(clip, updates)} onRemove={() => setPendingRemoval({ clip, stale: false })} onRemoveMetadata={() => setPendingRemoval({ clip, stale: true })} onCancelRemoval={() => setPendingRemoval(null)} onConfirmRemoval={() => void confirmRemoval()} />)}</div> : <div className="mt-7 rounded-2xl border border-white/[0.07] bg-[#0d0e13] p-8 text-center"><Database className="mx-auto size-6 text-zinc-700" /><p className="mt-3 text-sm font-medium text-zinc-400">No clips uploaded yet.</p></div>}
  </section>;
}

function Summary({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border border-white/[0.07] bg-[#0d0e13] p-3"><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-600">{label}</p><p className="mt-1.5 text-sm font-semibold text-zinc-200">{value}</p></div>; }
