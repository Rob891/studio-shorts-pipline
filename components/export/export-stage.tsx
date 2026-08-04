"use client";

import { AlertTriangle, Ban, CheckCircle2, Clock3, Download, Film, HardDrive, LoaderCircle, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { withRenderJobs } from "@/lib/projects/project-state";
import { saveProject } from "@/lib/projects/project-storage";
import { isTimelineCurrent, timelineIssues } from "@/lib/timeline/timeline-validation";
import { renderJobSummarySchema, type RenderJobSummary } from "@/lib/schemas/render-job";
import type { ViralStoryProject } from "@/types/project";
import { EXPORT_PRESETS } from "@/lib/render/export-presets";
import type { ExportPresetId } from "@/lib/schemas/project-management";

const activeStatuses = new Set(["queued", "preparing", "rendering", "encoding", "finalizing"]);
const formatDuration = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;
const formatBytes = (bytes: number | null) => bytes === null ? "—" : bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.ceil(bytes / 1_000)} KB`;
const formatDate = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

async function responseError(response: Response) {
  const body = await response.json().catch(() => null) as { error?: { message?: string } } | null;
  return body?.error?.message ?? "The local render operation failed.";
}

export function ExportStage({ project, onProjectChange }: { project: ViralStoryProject; onProjectChange: (project: ViralStoryProject) => void }) {
  const [jobs, setJobs] = useState<RenderJobSummary[]>(project.renderJobs);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const syncedKey = useRef("");
  const timeline = project.draftTimeline;
  const preset = EXPORT_PRESETS[project.preferredExportPresetId];
  const current = Boolean(project.script && project.narration && timeline && project.draftTimelineSavedAt && isTimelineCurrent(project));
  const active = jobs.find((job) => activeStatuses.has(job.status));

  const syncProject = useCallback((nextJobs: RenderJobSummary[]) => {
    const key = nextJobs.map((job) => `${job.id}:${job.status}:${job.updatedAt}`).join("|");
    if (key === syncedKey.current) return;
    syncedKey.current = key;
    const next = withRenderJobs(project, nextJobs);
    try { saveProject(next); onProjectChange(next); } catch { setError("Render history loaded, but browser project storage could not be updated."); }
  }, [onProjectChange, project]);

  const loadHistory = useCallback(async (quiet = false) => {
    try {
      const response = await fetch(`/api/render/history/${encodeURIComponent(project.id)}`, { cache: "no-store" });
      if (!response.ok) throw new Error(await responseError(response));
      const body = await response.json() as { jobs?: unknown };
      const parsed = renderJobSummarySchema.array().safeParse(body.jobs);
      if (!parsed.success) throw new Error("The render service returned invalid history data.");
      setJobs(parsed.data); syncProject(parsed.data); if (!quiet) setError(null);
    } catch (caught) { if (!quiet) setError(caught instanceof Error ? caught.message : "Render history could not be loaded."); }
  }, [project.id, syncProject]);

  useEffect(() => { const timer = window.setTimeout(() => void loadHistory(), 0); return () => window.clearTimeout(timer); }, [loadHistory]);
  useEffect(() => {
    if (!active) return;
    const initial = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => { setNow(Date.now()); void loadHistory(true); }, 1000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); };
  }, [active, loadHistory]);

  const blockers = useMemo(() => {
    const values: string[] = [];
    if (!project.script) values.push("Save a narration script.");
    if (!project.narration) values.push("Generate narration audio.");
    else if (project.script && project.narration.scriptSnapshot !== project.script.fullNarration) values.push("Regenerate narration from the current saved script.");
    if (!project.clips.length) values.push("Upload at least one video clip.");
    if (!timeline) values.push("Generate and save a draft timeline.");
    else {
      if (!project.draftTimelineSavedAt || project.draftTimelineSavedAt !== timeline.updatedAt) values.push("Save the current timeline changes.");
      values.push(...timelineIssues(project));
    }
    return [...new Set(values)];
  }, [project, timeline]);

  async function startRender() {
    if (!current || !timeline || !project.script || !project.narration || !project.draftTimelineSavedAt || busy || active) return;
    setBusy(true); setError(null);
    try {
      const response = await fetch("/api/render/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId: project.id, projectName: project.name, presetId: project.preferredExportPresetId, timeline, timelineSavedAt: project.draftTimelineSavedAt, script: project.script, narration: project.narration }) });
      if (!response.ok) throw new Error(await responseError(response));
      const body = await response.json() as { job?: unknown }; const parsed = renderJobSummarySchema.safeParse(body.job);
      if (!parsed.success) throw new Error("The render service returned an invalid job.");
      const next = [parsed.data, ...jobs.filter((job) => job.id !== parsed.data.id)]; setJobs(next); syncProject(next);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "The render could not be started."); } finally { setBusy(false); }
  }

  async function cancelRender(id: string) {
    setBusy(true); setError(null);
    try { const response = await fetch("/api/render/cancel", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ renderId: id }) }); if (!response.ok) throw new Error(await responseError(response)); await loadHistory(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "The render could not be cancelled."); } finally { setBusy(false); }
  }

  async function deleteRender(job: RenderJobSummary) {
    if (!window.confirm(`Delete ${job.filename ?? "this render record"}? This cannot be undone.`)) return;
    setBusy(true); setError(null);
    try { const response = await fetch(`/api/render/${job.id}`, { method: "DELETE" }); if (!response.ok) throw new Error(await responseError(response)); await loadHistory(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "The render could not be deleted."); } finally { setBusy(false); }
  }

  return <section id="export-stage" className="mt-10 rounded-3xl border border-white/[0.08] bg-[#0d0e13]/80 p-5 sm:p-7">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div><div className="flex flex-wrap items-center gap-2"><p className="text-xs font-semibold uppercase tracking-[0.17em] text-violet-300">Export · local renderer</p><span className="rounded-full border border-sky-300/15 bg-sky-300/[0.07] px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-sky-200">Remotion</span></div><h2 className="mt-2 text-xl font-semibold text-white">Render the saved timeline to MP4</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-500">The renderer uses the same composition as the editor preview. It does not regenerate or reinterpret any project content.</p></div><Film className="size-6 text-violet-300" /></div>
    {blockers.length > 0 && <div className="mt-6 rounded-xl border border-amber-300/15 bg-amber-300/[0.05] p-4" role="status"><p className="flex items-center gap-2 text-sm font-semibold text-amber-100"><AlertTriangle className="size-4" />Export is locked</p><ul className="mt-2 space-y-1 text-sm text-amber-100/60">{blockers.map((item) => <li key={item}>• {item}</li>)}</ul></div>}
    {error && <div className="mt-5 rounded-xl border border-red-300/15 bg-red-300/[0.05] p-4 text-sm text-red-100" role="alert">{error}</div>}
    <div className="mt-6"><label htmlFor="export-preset" className="text-xs font-semibold text-zinc-300">Export preset</label><select id="export-preset" value={project.preferredExportPresetId} onChange={(event) => { const next = { ...project, preferredExportPresetId: event.target.value as ExportPresetId, updatedAt: new Date().toISOString() }; saveProject(next); onProjectChange(next); }} disabled={Boolean(active)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#111219] px-3 py-3 text-sm text-white sm:max-w-md">{Object.values(EXPORT_PRESETS).map((item) => <option key={item.id} value={item.id}>{item.label} — {item.description}</option>)}</select></div>
    <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[["Resolution", `${preset.width} × ${preset.height}`], ["Frame rate", `${preset.fps} FPS`], ["Quality", preset.qualityMode], ["Estimated frames", timeline ? Math.ceil(timeline.durationSeconds * preset.fps).toLocaleString() : "—"]].map(([label, value]) => <div key={label} className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4"><p className="text-xs text-zinc-600">{label}</p><p className="mt-1 text-sm font-semibold text-zinc-200 capitalize">{value}</p></div>)}</div>
    <div className="mt-5 flex flex-col gap-3 rounded-xl border border-white/[0.07] bg-black/20 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="flex items-center gap-2 text-sm font-medium text-zinc-200"><HardDrive className="size-4 text-zinc-500" />Local H.264 export</p><p className="mt-1 text-xs leading-5 text-zinc-600">Rendering can use significant CPU, memory, and disk space. Available disk space is not estimated reliably in the browser.</p></div><Button onClick={startRender} disabled={!current || Boolean(active) || busy}>{busy && !active ? <LoaderCircle className="size-4 animate-spin" /> : <Film className="size-4" />}{jobs.some((job) => job.status === "completed") ? "Render Again" : "Render Final MP4"}</Button></div>
    {active && <div className="mt-5 rounded-2xl border border-violet-300/15 bg-violet-300/[0.04] p-5" aria-live="polite"><div className="flex items-center justify-between gap-3"><div><p className="flex items-center gap-2 text-sm font-semibold text-violet-100"><LoaderCircle className="size-4 animate-spin" />{active.stageMessage}</p><p className="mt-1 text-xs text-zinc-500">Elapsed {formatDuration((now - new Date(active.startedAt).getTime()) / 1000)} · Keep the local server running.</p></div><Button variant="outline" onClick={() => cancelRender(active.id)} disabled={busy}><Ban className="size-4" />Cancel</Button></div>{active.progress !== null && <div className="mt-4"><div className="h-2 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-violet-400 transition-[width]" style={{ width: `${Math.round(active.progress * 100)}%` }} /></div><p className="mt-2 text-right text-xs tabular-nums text-zinc-500">{Math.round(active.progress * 100)}%</p></div>}</div>}
    <div className="mt-8"><h3 className="text-sm font-semibold text-zinc-200">Render history</h3>{jobs.length === 0 ? <p className="mt-3 rounded-xl border border-dashed border-white/[0.08] p-5 text-sm text-zinc-600">No local renders yet.</p> : <div className="mt-3 space-y-4">{jobs.map((job) => {
      const completed = job.status === "completed"; const older = Boolean(timeline && (job.timelineId !== timeline.id || job.timelineUpdatedAt !== timeline.updatedAt));
      return <article key={job.id} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5">{completed && <video className="mb-4 aspect-[9/16] max-h-[430px] w-full rounded-xl bg-black object-contain" controls preload="metadata" src={`/api/render/download/${job.id}?inline=1`} aria-label={`Preview ${job.filename}`} />}<div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div className="min-w-0"><p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-zinc-100">{completed ? <CheckCircle2 className="size-4 text-emerald-300" /> : job.status === "cancelled" ? <Ban className="size-4 text-zinc-500" /> : <AlertTriangle className="size-4 text-amber-300" />}<span className="truncate">{job.filename ?? `Render ${job.id.slice(0, 8)}`}</span><span className="rounded-full border border-white/[0.08] px-2 py-0.5 text-[10px] uppercase text-zinc-500">{job.status}</span>{older && <span className="rounded-full border border-amber-300/15 bg-amber-300/[0.05] px-2 py-0.5 text-[10px] uppercase text-amber-200">older timeline</span>}</p><p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-600"><span><Clock3 className="mr-1 inline size-3" />{formatDate(job.completedAt ?? job.startedAt)}</span><span>{formatDuration(job.durationSeconds)}</span><span>{job.width} × {job.height} · {job.fps} FPS</span><span className="capitalize">{job.presetId} · {job.qualityMode}</span><span>{formatBytes(job.fileSizeBytes)}</span></p>{job.errorMessage && <p className="mt-2 text-xs text-red-200/70">{job.errorMessage}</p>}</div><div className="flex shrink-0 flex-wrap gap-2">{completed && <Button asChild variant="outline"><a href={`/api/render/download/${job.id}`}><Download className="size-4" />Download</a></Button>} {!activeStatuses.has(job.status) && <Button variant="ghost" onClick={() => deleteRender(job)} disabled={busy} aria-label={`Delete ${job.filename ?? "render"}`}><Trash2 className="size-4" />Delete</Button>}</div></div></article>;
    })}</div>}</div>
  </section>;
}
