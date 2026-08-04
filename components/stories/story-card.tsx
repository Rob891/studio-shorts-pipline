import { Check, Clock3, Lightbulb, Search, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { StoryIdea } from "@/lib/schemas/story-idea";

export function StoryCard({ story, selected, onSelect }: { story: StoryIdea; selected: boolean; onSelect: (story: StoryIdea) => void }) {
  return (
    <article className={cn("relative flex h-full flex-col rounded-2xl border bg-[#0d0e13] p-5 transition-all", selected ? "border-fuchsia-400/70 bg-fuchsia-500/[0.07] shadow-lg shadow-fuchsia-950/20" : "border-white/[0.08] hover:-translate-y-0.5 hover:border-white/[0.16]")} aria-label={`${story.title}${selected ? ", selected" : ""}`}>
      <div className="flex items-center justify-between gap-3"><span className="rounded-full border border-fuchsia-300/15 bg-fuchsia-300/[0.07] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-fuchsia-200">{story.tone}</span><span className="flex items-center gap-1 text-[11px] text-zinc-600"><Clock3 className="size-3" />{story.estimatedDurationSeconds}s</span></div>
      <h3 className="mt-5 pr-16 text-lg font-semibold leading-6 text-white">{story.title}</h3>
      {selected && <span className="absolute right-4 top-14 flex items-center gap-1 rounded-full bg-fuchsia-500 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-white"><Check className="size-3" />Selected</span>}
      <div className="mt-4 rounded-xl border border-fuchsia-400/10 bg-fuchsia-500/[0.05] p-3"><p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-fuchsia-300"><Sparkles className="size-3" />Opening hook</p><p className="mt-2 text-sm font-medium leading-5 text-zinc-200">“{story.hook}”</p></div>
      <p className="mt-4 text-sm leading-6 text-zinc-400">{story.summary}</p>
      <div className="mt-4"><p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600"><Lightbulb className="size-3" />Why it works</p><p className="mt-1.5 text-xs leading-5 text-zinc-500">{story.whyItWorks}</p></div>
      <ol className="mt-4 space-y-2 border-l border-white/[0.08] pl-3" aria-label="Story beats">{story.keyBeats.map((beat, index) => <li key={beat} className="text-xs leading-5 text-zinc-500"><span className="mr-2 font-mono text-[9px] text-fuchsia-300/60">0{index + 1}</span>{beat}</li>)}</ol>
      <div className="mt-4 flex flex-wrap gap-1.5">{story.searchKeywords.map((keyword) => <span key={keyword} className="inline-flex items-center gap-1 rounded-md border border-white/[0.07] px-2 py-1 text-[10px] text-zinc-600"><Search className="size-2.5" />{keyword}</span>)}</div>
      <Button type="button" variant={selected ? "default" : "outline"} className="mt-5 w-full" onClick={() => onSelect(story)} aria-pressed={selected} aria-label={`${selected ? "Selected" : "Select"} story: ${story.title}`}>{selected ? <><Check className="size-4" />Story selected</> : "Select story"}</Button>
    </article>
  );
}
