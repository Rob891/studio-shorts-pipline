import { Check, Mic2 } from "lucide-react";

import { cn } from "@/lib/utils";
import type { KokoroVoice } from "@/lib/schemas/generated-narration";

export function VoiceSelector({ voices, selectedId, disabled, onSelect }: { voices: KokoroVoice[]; selectedId: string; disabled: boolean; onSelect: (voiceId: string) => void }) {
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="radiogroup" aria-label="Kokoro voice"><>{voices.map((voice) => { const selected = voice.id === selectedId; return <button key={voice.id} type="button" role="radio" aria-checked={selected} disabled={disabled} onClick={() => onSelect(voice.id)} className={cn("relative rounded-xl border p-4 text-left transition-colors disabled:opacity-50", selected ? "border-violet-400/60 bg-violet-500/[0.08]" : "border-white/[0.08] bg-black/20 hover:border-white/[0.16]")}><div className="flex items-start justify-between"><span className="flex size-9 items-center justify-center rounded-lg bg-white/[0.05] text-zinc-400"><Mic2 className="size-4" /></span>{selected && <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-violet-300"><Check className="size-3" />Selected</span>}</div><p className="mt-3 text-sm font-semibold text-zinc-100">{voice.name}</p><p className="mt-1 text-[11px] text-zinc-500">{voice.accent} · {voice.genderPresentation}</p><p className="mt-2 text-xs leading-5 text-zinc-500">{voice.description}</p><p className="mt-3 text-[10px] text-zinc-700">Voice preview unavailable</p></button>; })}</></div>;
}
