"use client";

import { RefreshCcw } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";
import type { GeneratedNarration } from "@/lib/schemas/generated-narration";

export function NarrationPlayer({ narration, outdated }: { narration: GeneratedNarration; outdated: boolean }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  function restart() { if (!audioRef.current) return; audioRef.current.currentTime = 0; void audioRef.current.play(); }
  return <section className="rounded-2xl border border-white/[0.08] bg-[#0d0e13] p-5 sm:p-6" aria-label="Generated narration player"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-200">Local generation</span><span className="rounded-full border border-white/[0.08] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">WAV</span>{outdated && <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-200">Outdated</span>}</div><h3 className="mt-4 text-lg font-semibold text-white">{narration.voiceName} narration</h3><p className="mt-1 text-xs text-zinc-500">Kokoro · {narration.speed}× generation speed · {narration.durationSeconds.toFixed(1)} seconds · 24 kHz</p></div><Button type="button" variant="outline" onClick={restart}><RefreshCcw className="size-4" />Restart</Button></div><audio ref={audioRef} className="mt-5 w-full" src={narration.audioUrl} controls preload="metadata" aria-label={`${narration.voiceName} generated narration`}><track kind="captions" /></audio><p className="mt-3 text-[11px] text-zinc-600">Generated {new Date(narration.generatedAt).toLocaleString()} · Native controls support play, pause, seek, and volume.</p></section>;
}
