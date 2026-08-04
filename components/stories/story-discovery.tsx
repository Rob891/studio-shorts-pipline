"use client";

import { AlertCircle, BookOpenText, RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";

import { StoryCard } from "@/components/stories/story-card";
import { StoryGridSkeleton } from "@/components/stories/story-grid-skeleton";
import { SelectedStorySummary } from "@/components/stories/selected-story-summary";
import { Button } from "@/components/ui/button";
import { withGeneratedStories, withSelectedStory } from "@/lib/projects/project-state";
import { saveProject } from "@/lib/projects/project-storage";
import { storyDiscoveryResponseSchema } from "@/lib/schemas/story-discovery";
import type { StoryIdea } from "@/lib/schemas/story-idea";
import type { ViralStoryProject } from "@/types/project";

export function StoryDiscovery({ project, onProjectChange }: { project: ViralStoryProject; onProjectChange: (project: ViralStoryProject) => void }) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const person = project.selectedPerson;
  if (!person) return null;

  async function generateStories(regenerate = false) {
    if (!person) return;
    setIsGenerating(true); setError(null); setNotice(null);
    try {
      const response = await fetch("/api/stories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectPrompt: project.originalPrompt, person, excludeIds: regenerate ? project.stories.map((story) => story.id) : [] }) });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = typeof body === "object" && body && "error" in body && typeof body.error === "object" && body.error && "message" in body.error && typeof body.error.message === "string" ? body.error.message : "Story ideas could not be generated. Please try again.";
        throw new Error(message);
      }
      const parsed = storyDiscoveryResponseSchema.safeParse(body);
      if (!parsed.success) throw new Error("The story response had an unexpected format. Please try again.");
      if (new Set(parsed.data.stories.map((story) => story.id)).size !== 5) throw new Error("The response contained duplicate stories. Please regenerate them.");
      const updated = withGeneratedStories(project, parsed.data.stories, parsed.data.generatedAt, parsed.data.source);
      saveProject(updated); onProjectChange(updated);
      if (regenerate) setNotice(`Five fresh ${parsed.data.source === "gemini" ? "AI" : "demo"} story ideas were generated.`);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Something unexpected happened. Please retry."); }
    finally { setIsGenerating(false); }
  }

  function selectStory(story: StoryIdea) {
    const updated = withSelectedStory(project, story); saveProject(updated); onProjectChange(updated); setNotice(`“${story.title}” was saved to your project.`);
  }

  const hasStories = project.stories.length === 5;
  return (
    <section id="story-placeholder" className="mt-10 border-t border-white/[0.07] pt-10" aria-labelledby="stories-heading">
      <div className="rounded-2xl border border-white/[0.08] bg-[#0d0e13] p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"><div className="max-w-2xl"><div className="flex items-center gap-2"><span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${project.storiesSource === "gemini" ? "border-cyan-300/20 bg-cyan-300/10 text-cyan-200" : "border-fuchsia-300/20 bg-fuchsia-300/10 text-fuchsia-200"}`}>{project.storiesSource === "gemini" ? "Gemini AI" : "Story studio"}</span><span className="text-xs text-zinc-600">Research before publishing</span></div><h2 id="stories-heading" className="mt-4 text-2xl font-semibold tracking-tight text-white">Choose the story worth telling</h2><p className="mt-2 text-sm leading-6 text-zinc-500">Develop five distinct 45–60 second angles around {person.name}. These concepts are starting points and should be fact-checked later.</p></div>{hasStories && <Button type="button" variant="outline" onClick={() => generateStories(true)} disabled={isGenerating}><RefreshCw className={`size-4 ${isGenerating ? "animate-spin" : ""}`} />Regenerate stories</Button>}</div>
        <div className="mt-6 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-black/20 p-4"><div className="flex size-10 items-center justify-center rounded-xl bg-fuchsia-500/10 text-fuchsia-300"><span className="text-sm font-bold">{person.name.split(" ").map((part) => part[0]).join("").slice(0, 2)}</span></div><div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-600">Selected person</p><p className="mt-1 text-sm font-medium text-zinc-200">{person.name} · {person.category}</p></div></div>
        {!hasStories && !isGenerating && <div className="mt-6 flex flex-col gap-4 rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-6 sm:flex-row sm:items-center sm:justify-between"><div className="flex gap-3"><BookOpenText className="mt-0.5 size-5 text-fuchsia-300" /><div><p className="text-sm font-medium text-zinc-200">Ready to explore five story directions?</p><p className="mt-1 text-xs text-zinc-600">Each idea includes a hook, narrative beats, tone, and research terms.</p></div></div><Button type="button" onClick={() => generateStories()}>Generate five stories<Sparkles className="size-4" /></Button></div>}
      </div>
      {error && <div className="mt-4 flex flex-col gap-4 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between" role="alert"><div className="flex gap-3"><AlertCircle className="mt-0.5 size-4 text-rose-300" /><div><p className="text-sm font-medium text-rose-100">We couldn’t generate story ideas</p><p className="mt-1 text-xs text-rose-200/60">{error}</p></div></div><Button type="button" variant="outline" onClick={() => generateStories(hasStories)}>Try again</Button></div>}
      <p className="sr-only" aria-live="polite">{isGenerating ? "Generating five story ideas." : notice}</p>{notice && !isGenerating && <p className="mt-4 text-sm text-emerald-300" role="status">{notice}</p>}
      <div className="mt-6">{isGenerating ? <><p className="mb-3 text-sm text-zinc-400" role="status">Developing five story ideas…</p><StoryGridSkeleton /></> : hasStories ? <div className="space-y-5">{project.selectedStory && <SelectedStorySummary story={project.selectedStory} onContinue={() => document.getElementById("script-placeholder")?.scrollIntoView({ behavior: "smooth", block: "center" })} />}<div className="grid gap-4 lg:grid-cols-2">{project.stories.map((story) => <StoryCard key={story.id} story={story} selected={project.selectedStory?.id === story.id} onSelect={selectStory} />)}</div></div> : null}</div>
    </section>
  );
}
