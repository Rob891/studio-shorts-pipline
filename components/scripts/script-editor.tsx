"use client";

import { BookOpenCheck, Clock3, RefreshCw, Save, Sparkles, WandSparkles, WholeWord } from "lucide-react";
import { useState } from "react";

import { ScriptScenes } from "@/components/scripts/script-scenes";
import { Button } from "@/components/ui/button";
import { countWords, estimateNarrationDuration } from "@/lib/schemas/generated-script";
import type { GeneratedScript, ScriptInstruction } from "@/lib/schemas/generated-script";

const rewriteActions: { instruction: ScriptInstruction; label: string }[] = [
  { instruction: "rewrite-hook", label: "Rewrite hook" },
  { instruction: "shorten", label: "Shorten" },
  { instruction: "make-more-dramatic", label: "More dramatic" },
  { instruction: "make-more-factual", label: "More factual" },
  { instruction: "improve-ending", label: "Improve ending" },
];

export function ScriptEditor({ script, initialDraft, isSaved, busy, onSave, onRewrite }: { script: GeneratedScript; initialDraft: string; isSaved: boolean; busy: boolean; onSave: (draft: string) => boolean; onRewrite: (instruction: ScriptInstruction, currentScript: string) => void }) {
  const [draft, setDraft] = useState(initialDraft);
  const [savedDraft, setSavedDraft] = useState(initialDraft);
  const words = countWords(draft);
  const duration = estimateNarrationDuration(words);
  const dirty = draft.trim() !== savedDraft.trim();

  function save() {
    if (onSave(draft)) setSavedDraft(draft.trim());
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/[0.08] bg-[#0d0e13] p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex items-center gap-2"><span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${script.source === "gemini" ? "border-cyan-300/20 bg-cyan-300/10 text-cyan-200" : "border-amber-300/20 bg-amber-300/10 text-amber-200"}`}>{script.source === "gemini" ? "Gemini AI" : "Demo data"}</span>{(!isSaved || dirty) && <span className="text-xs font-medium text-amber-300">{dirty ? "Unsaved changes" : "Unsaved draft"}</span>}</div><h2 className="mt-4 text-2xl font-semibold tracking-tight text-white">{script.title}</h2></div><div className="flex gap-4 text-xs text-zinc-500"><span className="flex items-center gap-1.5"><WholeWord className="size-3.5" />{words} words</span><span className="flex items-center gap-1.5"><Clock3 className="size-3.5" />~{duration}s at 150 WPM</span></div></div>
        <label htmlFor="narration-editor" className="mt-6 block text-xs font-semibold uppercase tracking-[0.15em] text-zinc-500">Full narration</label>
        <textarea id="narration-editor" value={draft} onChange={(event) => setDraft(event.target.value)} rows={14} maxLength={5000} className="mt-3 w-full resize-y rounded-xl border border-white/[0.08] bg-black/25 p-4 text-[15px] leading-7 text-zinc-200 outline-none transition-colors placeholder:text-zinc-700 focus:border-violet-400/50" aria-describedby="narration-metrics" />
        <div id="narration-metrics" className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className={`text-xs ${words >= 110 && words <= 150 ? "text-emerald-300" : "text-amber-300"}`}>{words >= 110 && words <= 150 ? "Within the 110–150 word target" : "Outside the recommended 110–150 word range"}</p><Button type="button" onClick={save} disabled={(isSaved && !dirty) || !draft.trim() || busy}><Save className="size-4" />Save changes</Button></div>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-[#0d0e13] p-5"><div className="flex items-center gap-2"><WandSparkles className="size-4 text-violet-300" /><h3 className="text-sm font-semibold text-zinc-200">Rewrite tools</h3></div><p className="mt-1 text-xs text-zinc-600">Each action replaces the current draft with a newly generated complete script.</p><div className="mt-4 flex flex-wrap gap-2">{rewriteActions.map((action) => <Button key={action.instruction} type="button" variant="outline" onClick={() => onRewrite(action.instruction, draft)} disabled={busy}>{action.instruction === "rewrite-hook" ? <Sparkles className="size-3.5" /> : <BookOpenCheck className="size-3.5" />}{action.label}</Button>)}<Button type="button" variant="outline" onClick={() => onRewrite("regenerate", draft)} disabled={busy}><RefreshCw className={`size-3.5 ${busy ? "animate-spin" : ""}`} />Regenerate entire script</Button></div></div>

      <div className="grid gap-5 xl:grid-cols-[1fr_0.7fr]"><ScriptScenes scenes={script.scenes} /><aside className="h-fit rounded-2xl border border-white/[0.08] bg-[#0d0e13] p-5"><p className="text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-600">Ending question</p><p className="mt-3 text-sm leading-6 text-zinc-300">{script.endingQuestion}</p></aside></div>
    </div>
  );
}
