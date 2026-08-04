"use client";

import Link from "next/link";
import { AlertTriangle, LoaderCircle, Plus } from "lucide-react";
import { useEffect, useState } from "react";

import { PersonDiscovery } from "@/components/people/person-discovery";
import { ProgressSteps } from "@/components/project/progress-steps";
import { ExportStage } from "@/components/export/export-stage";
import { ProjectActions } from "@/components/projects/project-actions";
import { StoryDiscovery } from "@/components/stories/story-discovery";
import { ScriptDiscovery } from "@/components/scripts/script-discovery";
import { VoiceStage } from "@/components/voice/voice-stage";
import { ClipLibrary } from "@/components/clips/clip-library";
import { EditorStage } from "@/components/editor/editor-stage";
import { PublishStage } from "@/components/youtube/publish-stage";
import { Button } from "@/components/ui/button";
import { getProjectProgress } from "@/lib/projects/project-progress";
import { isNarrationCurrent } from "@/lib/projects/project-state";
import { readProject } from "@/lib/projects/project-storage";
import type { ViralStoryProject } from "@/types/project";

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const [project, setProject] = useState<ViralStoryProject | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setProject(readProject(projectId));
      setLoading(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [projectId]);

  if (loading) return <div className="flex min-h-[50vh] items-center justify-center" role="status"><LoaderCircle className="size-6 animate-spin text-violet-300" /><span className="sr-only">Loading project</span></div>;

  if (!project) {
    return <div className="mx-auto flex min-h-[60vh] max-w-xl items-center px-4 py-12 text-center sm:px-8"><div className="w-full rounded-2xl border border-amber-300/15 bg-amber-300/[0.05] p-8"><AlertTriangle className="mx-auto size-8 text-amber-200" /><h2 className="mt-5 text-xl font-semibold text-white">This project isn’t available</h2><p className="mt-2 text-sm leading-6 text-zinc-500">It may not exist on this device, or its saved data was incomplete and has been cleared safely.</p><Button asChild className="mt-6"><Link href="/create"><Plus className="size-4" />Create a new project</Link></Button></div></div>;
  }

  const progress = getProjectProgress(project);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-10">
      <ProgressSteps active={progress.activeStep} completedThrough={progress.completedThrough} />
      <section className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 sm:flex-row sm:items-center"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-600">Project settings</p><h1 className="mt-1 text-xl font-semibold text-white">{project.name}</h1><p className="mt-1 text-xs text-zinc-600">ID {project.id} remains immutable when renamed.</p></div><ProjectActions project={project} onChange={(next) => { if (next) setProject(next); }} /></section>
      <div className="mt-10 flex flex-col justify-between gap-3 border-b border-white/[0.07] pb-7 sm:flex-row sm:items-end"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300">Production flow</p><h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Build your story, step by step.</h2></div><p className="max-w-sm text-sm leading-6 text-zinc-500">Choose the person at the center of your short-form story.</p></div>
      <div className="mt-6"><PersonDiscovery project={project} onProjectChange={setProject} /></div>
      {project.selectedPerson ? <StoryDiscovery project={project} onProjectChange={setProject} /> : <div id="story-placeholder" className="mt-10 rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.02] p-6"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-600">Story · locked</p><h2 className="mt-2 text-lg font-semibold text-zinc-400">Select a famous person to unlock story discovery.</h2></div>}
      {project.selectedStory ? <ScriptDiscovery project={project} onProjectChange={setProject} /> : <div id="script-placeholder" className="mt-10 rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.02] p-6"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-600">Script · locked</p><h2 className="mt-2 text-lg font-semibold text-zinc-400">Select a story to unlock narration generation.</h2></div>}
      {(["script-saved", "voice-generated", "clips-added"].includes(project.status)) && project.script ? <VoiceStage project={project} onProjectChange={setProject} /> : <div id="voice-placeholder" className="mt-10 rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.02] p-6"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-600">Voice · locked</p><h2 className="mt-2 text-lg font-semibold text-zinc-400">Save the narration script to unlock local voice generation.</h2></div>}
      {isNarrationCurrent(project) ? <ClipLibrary project={project} onProjectChange={setProject} /> : <div id="clips-placeholder" className="mt-10 rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.02] p-6"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-600">Clips · locked</p><h2 className="mt-2 text-lg font-semibold text-zinc-400">Generate current narration audio to unlock local clip management.</h2><p className="mt-2 text-sm text-zinc-600">Existing uploaded files are preserved if the narration becomes outdated.</p></div>}
      {(isNarrationCurrent(project) && project.clips.length > 0) || project.draftTimeline ? <EditorStage project={project} onProjectChange={setProject} /> : <div id="editor-placeholder" className="mt-10 rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.02] p-6"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-600">Edit · locked</p><h2 className="mt-2 text-lg font-semibold text-zinc-400">Add at least one clip after generating narration to unlock the draft editor.</h2></div>}
      <ExportStage project={project} onProjectChange={setProject} />
      <PublishStage project={project} />
    </div>
  );
}
