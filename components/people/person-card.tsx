import { BriefcaseBusiness, Check, Clapperboard, Landmark, Music2, Radio, Search, Sparkles, Trophy, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FamousPerson } from "@/lib/schemas/famous-person";

const categoryIcons = {
  Athlete: Trophy,
  Musician: Music2,
  Actor: Clapperboard,
  Creator: Sparkles,
  Business: BriefcaseBusiness,
  Politics: Landmark,
  "Internet Personality": Radio,
  "Historical Figure": Landmark,
  Other: UserRound,
};

function initials(name: string) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

export function PersonCard({ person, selected, onSelect }: { person: FamousPerson; selected: boolean; onSelect: (person: FamousPerson) => void }) {
  const Icon = categoryIcons[person.category];
  return (
    <article className={cn("relative flex h-full flex-col rounded-2xl border bg-[#0d0e13] p-5 transition-all", selected ? "border-violet-400/70 bg-violet-500/[0.07] shadow-lg shadow-violet-950/20" : "border-white/[0.08] hover:-translate-y-0.5 hover:border-white/[0.16] hover:bg-[#101117]")} aria-label={`${person.name}, ${person.category}${selected ? ", selected" : ""}`}>
      {selected && <span className="absolute right-4 top-4 flex items-center gap-1.5 rounded-full bg-violet-500 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white"><Check className="size-3" />Selected</span>}
      <div className="flex items-center gap-3 pr-20">
        <div className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/30 via-fuchsia-500/20 to-cyan-400/20 text-sm font-bold text-violet-100 ring-1 ring-white/10">
          {initials(person.name)}
          <span className="absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-md border border-[#0d0e13] bg-zinc-800 text-zinc-300"><Icon className="size-3" /></span>
        </div>
        <div className="min-w-0"><h3 className="truncate text-base font-semibold text-white">{person.name}</h3><p className="mt-0.5 text-xs font-medium text-violet-300">{person.category}</p></div>
      </div>

      <dl className="mt-5 space-y-4 text-sm">
        <div><dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600">Known for</dt><dd className="mt-1.5 leading-5 text-zinc-300">{person.knownFor}</dd></div>
        <div><dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600">Why they may be interesting</dt><dd className="mt-1.5 leading-5 text-zinc-400">{person.trendingReason}</dd></div>
        <div className="rounded-xl border border-violet-400/10 bg-violet-500/[0.06] p-3"><dt className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-violet-300"><Sparkles className="size-3" />Story angle</dt><dd className="mt-1.5 leading-5 text-zinc-300">{person.suggestedStoryAngle}</dd></div>
      </dl>

      <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Search keywords">
        {person.searchKeywords.map((keyword) => <span key={keyword} className="inline-flex items-center gap-1 rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[10px] text-zinc-500"><Search className="size-2.5" />{keyword}</span>)}
      </div>

      <Button type="button" variant={selected ? "default" : "outline"} className="mt-5 w-full" onClick={() => onSelect(person)} aria-pressed={selected} aria-label={`${selected ? "Selected" : "Select"} ${person.name}`}>
        {selected ? <><Check className="size-4" />Person selected</> : "Select person"}
      </Button>
    </article>
  );
}
