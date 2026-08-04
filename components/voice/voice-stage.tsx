"use client";

import { AlertCircle, Info, LoaderCircle, Mic2, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { NarrationPlayer } from "@/components/voice/narration-player";
import { VoiceSelector } from "@/components/voice/voice-selector";
import { VoiceServiceStatus, type VoiceServiceState } from "@/components/voice/voice-service-status";
import { Button } from "@/components/ui/button";
import { isNarrationCurrent, withGeneratedNarration, withoutNarration, withVoiceSettings } from "@/lib/projects/project-state";
import { saveProject } from "@/lib/projects/project-storage";
import { generatedNarrationSchema, kokoroVoicesResponseSchema } from "@/lib/schemas/generated-narration";
import type { KokoroVoice } from "@/lib/schemas/generated-narration";
import type { ViralStoryProject } from "@/types/project";

const speeds = [0.85, 0.9, 1, 1.1, 1.2];
const startCommand = "cd voice-service\nsource .venv/bin/activate\nPYTORCH_ENABLE_MPS_FALLBACK=1 uvicorn app.main:app --reload --port 8000";

export function VoiceStage({ project, onProjectChange }: { project: ViralStoryProject; onProjectChange: (project: ViralStoryProject) => void }) {
  const [serviceState, setServiceState] = useState<VoiceServiceState>("checking");
  const [voices, setVoices] = useState<KokoroVoice[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inFlight = useRef(false);
  const script = project.script;
  const narration = project.narration;
  const current = isNarrationCurrent(project);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch("/api/voice/health", { cache: "no-store" }), fetch("/api/voice/voices", { cache: "no-store" })]).then(async ([health, voiceResponse]) => {
      if (!health.ok || !voiceResponse.ok) throw new Error("unavailable");
      const parsed = kokoroVoicesResponseSchema.safeParse(await voiceResponse.json());
      if (!parsed.success) throw new Error("invalid");
      if (!cancelled) { setVoices(parsed.data.voices); setServiceState("ready"); }
    }).catch(() => { if (!cancelled) setServiceState("unavailable"); });
    return () => { cancelled = true; };
  }, []);

  if (!script) return null;

  function persistSettings(voiceId: string, speed: number) {
    try { const updated = withVoiceSettings(project, { voiceId, speed }); saveProject(updated); onProjectChange(updated); setError(null); }
    catch { setError("Voice settings could not be saved in this browser."); }
  }

  async function generate() {
    const savedScript = project.script;
    if (!savedScript || inFlight.current || project.status === "script-generated") return;
    if (narration && !window.confirm("Generate a new narration? The current audio will remain available until the replacement succeeds.")) return;
    inFlight.current = true; setBusy(true); setError(null); setNotice(null);
    try {
      const response = await fetch("/api/voice/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: savedScript.fullNarration, voiceId: project.voiceSettings.voiceId, speed: project.voiceSettings.speed, projectId: project.id, scriptId: savedScript.id, scriptWordCount: savedScript.wordCount }) });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = typeof body === "object" && body && "error" in body && typeof body.error === "object" && body.error && "message" in body.error && typeof body.error.message === "string" ? body.error.message : "Narration generation failed.";
        throw new Error(message);
      }
      const parsed = generatedNarrationSchema.safeParse(body);
      if (!parsed.success) throw new Error("The voice service returned invalid narration metadata.");
      const updated = withGeneratedNarration(project, parsed.data); saveProject(updated); onProjectChange(updated); setNotice("Narration generated locally and saved to this project.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Narration generation failed. Please retry."); }
    finally { inFlight.current = false; setBusy(false); }
  }

  async function remove() {
    if (!narration || !window.confirm("Remove this narration? The local WAV file will be deleted.")) return;
    setBusy(true); setError(null);
    try {
      const response = await fetch("/api/voice/audio", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: narration.projectId, filename: narration.filename }) });
      if (!response.ok) throw new Error("The narration could not be removed. Please try again.");
      const updated = withoutNarration(project); saveProject(updated); onProjectChange(updated); setNotice("Narration removed.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "The narration could not be removed."); }
    finally { setBusy(false); }
  }

  const selectedVoice = voices.find((voice) => voice.id === project.voiceSettings.voiceId);
  return <section id="voice-placeholder" className="mt-10 border-t border-white/[0.07] pt-10" aria-labelledby="voice-heading"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div className="flex items-center gap-3"><div className="flex size-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-300"><Mic2 className="size-5" /></div><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">Voice stage</p><h2 id="voice-heading" className="mt-1 text-2xl font-semibold tracking-tight text-white">Generate the narration</h2></div></div><VoiceServiceStatus state={serviceState} /></div>
    {serviceState === "unavailable" && <div className="mt-5 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] p-4" role="alert"><p className="text-sm font-medium text-rose-100">The local voice service is unavailable. Start the Kokoro server and try again.</p><pre className="mt-3 overflow-x-auto rounded-lg bg-black/30 p-3 text-[11px] leading-5 text-rose-100/70"><code>{startCommand}</code></pre></div>}
    {narration && !current && <div className="mt-5 flex gap-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-4" role="alert"><AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-200" /><p className="text-sm leading-6 text-amber-100/70">Your saved script has changed since this narration was generated. Regenerate the voice to keep them synchronized. The existing audio remains playable.</p></div>}
    <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#0d0e13] p-5 sm:p-7"><div className="grid gap-4 sm:grid-cols-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-600">Saved script</p><p className="mt-2 text-sm font-medium text-zinc-200">{script.title}</p></div><div><p className="text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-600">Words</p><p className="mt-2 text-sm font-medium text-zinc-200">{script.wordCount}</p></div><div><p className="text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-600">Estimated read</p><p className="mt-2 text-sm font-medium text-zinc-200">~{script.estimatedDurationSeconds}s</p></div></div><div className="mt-6 flex items-center gap-2"><span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-200">Local Kokoro</span><span className="text-xs text-zinc-600">Audio is generated on your computer.</span></div>
      <div className="mt-7"><p className="mb-3 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-500">Choose a voice</p>{voices.length ? <VoiceSelector voices={voices} selectedId={project.voiceSettings.voiceId} disabled={busy} onSelect={(voiceId) => persistSettings(voiceId, project.voiceSettings.speed)} /> : <div className="flex items-center gap-2 text-sm text-zinc-600" role="status"><LoaderCircle className="size-4 animate-spin" />Waiting for voice service…</div>}</div>
      <div className="mt-7"><p className="text-xs font-semibold uppercase tracking-[0.15em] text-zinc-500">Generation speed</p><div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Narration generation speed">{speeds.map((speed) => <button key={speed} type="button" role="radio" aria-checked={project.voiceSettings.speed === speed} disabled={busy} onClick={() => persistSettings(project.voiceSettings.voiceId, speed)} className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${project.voiceSettings.speed === speed ? "border-violet-400/60 bg-violet-500/10 text-violet-200" : "border-white/[0.08] text-zinc-500 hover:text-zinc-200"}`}>{speed.toFixed(speed === 1 ? 1 : 2).replace(/0$/, "")}×</button>)}</div><p className="mt-2 text-xs text-zinc-600">Lower values sound slower. Higher values sound faster and shorten the final audio.</p></div>
      <div className="mt-7 flex flex-wrap items-center gap-3"><Button type="button" onClick={generate} disabled={busy || serviceState !== "ready" || !selectedVoice}>{busy ? <><LoaderCircle className="size-4 animate-spin" />Generating narration locally…</> : narration ? <><RotateCcw className="size-4" />Regenerate narration</> : <><Mic2 className="size-4" />Generate narration</>}</Button>{narration && <Button type="button" variant="ghost" onClick={remove} disabled={busy} className="text-rose-300 hover:text-rose-200"><Trash2 className="size-4" />Remove narration</Button>}</div>
    </div>
    {error && <div className="mt-4 flex gap-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] p-4" role="alert"><AlertCircle className="mt-0.5 size-4 text-rose-300" /><p className="text-sm text-rose-100">{error}</p></div>}{notice && <p className="mt-4 flex items-center gap-2 text-sm text-emerald-300" role="status"><Info className="size-4" />{notice}</p>}
    {narration && <div className="mt-5"><NarrationPlayer narration={narration} outdated={!current} /></div>}
  </section>;
}
