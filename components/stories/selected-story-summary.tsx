import { ArrowRight, CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { StoryIdea } from "@/lib/schemas/story-idea";

export function SelectedStorySummary({ story, onContinue }: { story: StoryIdea; onContinue: () => void }) {
  return <aside className="flex flex-col gap-4 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.06] p-5 sm:flex-row sm:items-center sm:justify-between" aria-live="polite"><div className="flex gap-3"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-300" /><div><p className="text-sm font-semibold text-white">“{story.title}” is saved</p><p className="mt-1 text-sm text-zinc-400">Your story angle is ready. Script generation will be added in the next phase.</p></div></div><Button type="button" variant="outline" onClick={onContinue}>Continue to script<ArrowRight className="size-4" /></Button></aside>;
}
