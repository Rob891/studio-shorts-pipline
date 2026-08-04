"use client";

import { AlertCircle, FileText, ShieldAlert, Sparkles } from "lucide-react";
import { useRef, useState } from "react";

import { ScriptEditor } from "@/components/scripts/script-editor";
import { Button } from "@/components/ui/button";
import { withGeneratedScript, withSavedScript } from "@/lib/projects/project-state";
import { saveProject } from "@/lib/projects/project-storage";
import { generatedScriptSchema, scriptTones } from "@/lib/schemas/generated-script";
import type { ScriptInstruction, ScriptTone } from "@/lib/schemas/generated-script";
import type { ViralStoryProject } from "@/types/project";

export function ScriptDiscovery({ project, onProjectChange }: { project: ViralStoryProject; onProjectChange: (project: ViralStoryProject) => void }) {
  const [targetDuration, setTargetDuration] = useState(55);
  const [tone, setTone] = useState<ScriptTone>("engaging");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inFlight = useRef(false);
  const person = project.selectedPerson;
  const story = project.selectedStory;
  if (!person || !story) return null;

  async function requestScript(instruction: ScriptInstruction, currentScript?: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true); setError(null); setNotice(null);
    try {
      const response = await fetch("/api/scripts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person, story, targetDurationSeconds: targetDuration, tone, instruction, currentScript }) });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = typeof body === "object" && body && "error" in body && typeof body.error === "object" && body.error && "message" in body.error && typeof body.error.message === "string" ? body.error.message : "The narration script could not be generated.";
        throw new Error(message);
      }
      const parsed = generatedScriptSchema.safeParse(body);
      if (!parsed.success || !parsed.data.fullNarration.trim()) throw new Error("The script response was incomplete. Please retry.");
      const updated = withGeneratedScript(project, parsed.data);
      saveProject(updated); onProjectChange(updated);
      setNotice(parsed.data.source === "mock" ? "Gemini was unavailable, so a validated demo script was generated." : "A new Gemini narration draft is ready. Review and save it when you’re happy.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Something unexpected happened. Please retry."); }
    finally { inFlight.current = false; setBusy(false); }
  }

  function saveDraft(draft: string) {
    try {
      const updated = withSavedScript(project, draft);
      saveProject(updated); onProjectChange(updated); setNotice("Narration changes saved to this project."); setError(null); return true;
    } catch { setError("Your changes could not be saved in this browser. Check available storage and try again."); return false; }
  }

  return (
    <section id="script-placeholder" className="mt-10 border-t border-white/[0.07] pt-10" aria-labelledby="script-heading">
      <div className="mb-5 flex items-center gap-3"><div className="flex size-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300"><FileText className="size-5" /></div><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">Script stage</p><h2 id="script-heading" className="mt-1 text-2xl font-semibold tracking-tight text-white">Write the narration</h2></div></div>
      <div className="mb-5 flex gap-3 rounded-xl border border-amber-300/15 bg-amber-300/[0.05] p-4"><ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-200" /><p className="text-xs leading-5 text-amber-100/70"><strong className="font-semibold text-amber-100">Verify before publishing.</strong> AI-generated scripts may contain factual errors. Creative hooks are not proof of factual accuracy, and every claim should be checked against reliable sources.</p></div>
      {!project.script ? <div className="rounded-2xl border border-white/[0.08] bg-[#0d0e13] p-5 sm:p-7"><div className="grid gap-4 sm:grid-cols-2"><div><p className="text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-600">Selected person</p><p className="mt-2 text-sm font-medium text-zinc-200">{person.name}</p></div><div><p className="text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-600">Selected story</p><p className="mt-2 text-sm font-medium text-zinc-200">{story.title}</p></div></div><p className="mt-6 text-sm leading-6 text-zinc-500">Generate one structured narration with a fast hook, short spoken sentences, five-to-eight scenes, visual cues, and a natural ending question.</p><div className="mt-6 grid gap-4 sm:grid-cols-2"><label className="text-xs font-medium text-zinc-400">Target duration<select value={targetDuration} onChange={(event) => setTargetDuration(Number(event.target.value))} className="mt-2 block h-10 w-full rounded-lg border border-white/10 bg-black/30 px-3 text-sm text-zinc-200 outline-none">{[45, 50, 55, 60].map((value) => <option key={value} value={value}>{value} seconds</option>)}</select></label><label className="text-xs font-medium text-zinc-400">Tone<select value={tone} onChange={(event) => setTone(event.target.value as ScriptTone)} className="mt-2 block h-10 w-full rounded-lg border border-white/10 bg-black/30 px-3 text-sm capitalize text-zinc-200 outline-none">{scriptTones.map((value) => <option key={value} value={value}>{value}</option>)}</select></label></div><Button type="button" className="mt-6" onClick={() => requestScript("generate")} disabled={busy}>{busy ? "Generating script…" : "Generate script"}<Sparkles className="size-4" /></Button></div> : <ScriptEditor key={project.script.id} script={project.script} initialDraft={project.scriptDraft ?? project.script.fullNarration} isSaved={project.status === "script-saved"} busy={busy} onSave={saveDraft} onRewrite={requestScript} />}
      {error && <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] p-4" role="alert"><div className="flex gap-3"><AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-300" /><p className="text-sm text-rose-100">{error}</p></div><Button type="button" variant="outline" onClick={() => requestScript(project.script ? "regenerate" : "generate", project.scriptDraft ?? undefined)} disabled={busy}>Retry</Button></div>}
      {notice && <p className="mt-4 text-sm text-emerald-300" role="status">{notice}</p>}
    </section>
  );
}
