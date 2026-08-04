"use client";

import { AlertCircle, RefreshCw, Sparkles, WandSparkles } from "lucide-react";
import { useState } from "react";

import { PersonGrid } from "@/components/people/person-grid";
import { PersonGridSkeleton } from "@/components/people/person-grid-skeleton";
import { SelectedPersonSummary } from "@/components/people/selected-person-summary";
import { Button } from "@/components/ui/button";
import { withGeneratedPeople, withSelectedPerson } from "@/lib/projects/project-state";
import { saveProject } from "@/lib/projects/project-storage";
import { peopleDiscoveryResponseSchema } from "@/lib/schemas/people-discovery";
import type { FamousPerson } from "@/lib/schemas/famous-person";
import type { ViralStoryProject } from "@/types/project";

type PersonDiscoveryProps = {
  project: ViralStoryProject;
  onProjectChange: (project: ViralStoryProject) => void;
};

export function PersonDiscovery({ project, onProjectChange }: PersonDiscoveryProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function generatePeople(regenerate = false) {
    setIsGenerating(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/people", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: project.originalPrompt, excludeIds: regenerate ? project.people.map((person) => person.id) : [] }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = typeof body === "object" && body && "error" in body && typeof body.error === "object" && body.error && "message" in body.error && typeof body.error.message === "string" ? body.error.message : "Demo people could not be generated. Please try again.";
        throw new Error(message);
      }

      const parsed = peopleDiscoveryResponseSchema.safeParse(body);
      if (!parsed.success) throw new Error("The demo response had an unexpected format. Please try again.");
      if (new Set(parsed.data.people.map((person) => person.id)).size !== 5) throw new Error("The demo results contained duplicates. Please regenerate them.");

      const updated = withGeneratedPeople(project, parsed.data.people, parsed.data.generatedAt, parsed.data.source);
      saveProject(updated);
      onProjectChange(updated);
      if (regenerate) setNotice(`A fresh set of five ${parsed.data.source === "gemini" ? "AI" : "demo"} people was generated.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something unexpected happened. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  }

  function selectPerson(person: FamousPerson) {
    const updated = withSelectedPerson(project, person);
    saveProject(updated);
    onProjectChange(updated);
    setNotice(`${person.name} was saved to your project.`);
  }

  const hasPeople = project.people.length === 5;

  return (
    <section aria-labelledby="people-heading">
      <div className="rounded-2xl border border-white/[0.08] bg-[#0d0e13] p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2"><span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${project.peopleSource === "gemini" ? "border-cyan-300/20 bg-cyan-300/10 text-cyan-200" : "border-amber-300/20 bg-amber-300/10 text-amber-200"}`}>{project.peopleSource === "gemini" ? "Gemini AI" : "Demo data"}</span><span className="text-xs text-zinc-600">Suggestions, not verified live trends</span></div>
            <h2 id="people-heading" className="mt-4 text-2xl font-semibold tracking-tight text-white">Discover your famous person</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-500">We’ll use your original idea to assemble five strong candidates through the configured discovery provider.</p>
          </div>
          {hasPeople && <Button type="button" variant="outline" onClick={() => generatePeople(true)} disabled={isGenerating} aria-label="Regenerate five demo people"><RefreshCw className={`size-4 ${isGenerating ? "animate-spin" : ""}`} />Regenerate people</Button>}
        </div>
        <div className="mt-6 rounded-xl border border-white/[0.07] bg-black/20 p-4"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-600">Original prompt</p><blockquote className="mt-2 text-sm leading-6 text-zinc-300">“{project.originalPrompt}”</blockquote></div>

        {!hasPeople && !isGenerating && <div className="mt-6 flex flex-col gap-4 rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-6 sm:flex-row sm:items-center sm:justify-between"><div className="flex gap-3"><WandSparkles className="mt-0.5 size-5 shrink-0 text-violet-300" /><div><p className="text-sm font-medium text-zinc-200">Ready to explore five candidates?</p><p className="mt-1 text-xs leading-5 text-zinc-600">Every response is checked against the same validation rules.</p></div></div><Button type="button" onClick={() => generatePeople()} disabled={isGenerating}>Generate five people<Sparkles className="size-4" /></Button></div>}
      </div>

      {error && <div className="mt-4 flex flex-col gap-4 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between" role="alert"><div className="flex gap-3"><AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-300" /><div><p className="text-sm font-medium text-rose-100">We couldn’t load demo people</p><p className="mt-1 text-xs text-rose-200/60">{error}</p></div></div><Button type="button" variant="outline" onClick={() => generatePeople(hasPeople)} disabled={isGenerating}>Try again</Button></div>}
      <p className="sr-only" aria-live="polite">{isGenerating ? "Generating five people." : notice}</p>
      {notice && !isGenerating && <p className="mt-4 text-sm text-emerald-300" role="status">{notice}</p>}

      <div className="mt-6">
        {isGenerating ? <><p className="mb-3 text-sm text-zinc-400" role="status">Generating five people…</p><PersonGridSkeleton /></> : hasPeople ? <div className="space-y-5">{project.selectedPerson && <SelectedPersonSummary person={project.selectedPerson} onContinue={() => document.getElementById("story-placeholder")?.scrollIntoView({ behavior: "smooth", block: "center" })} />}<PersonGrid people={project.people} selectedPerson={project.selectedPerson} onSelect={selectPerson} /></div> : null}
      </div>
    </section>
  );
}
