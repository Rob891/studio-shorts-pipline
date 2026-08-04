"use client";

import { RefreshCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DraftTimeline } from "@/lib/schemas/draft-timeline";
import type { GeneratedScript } from "@/lib/schemas/generated-script";
import type { ProjectClip } from "@/lib/schemas/project-clip";

export function ScenePanel({ script, timeline, projectClips, onRegenerate }: { script: GeneratedScript; timeline: DraftTimeline; projectClips: ProjectClip[]; onRegenerate: (sceneId: string) => void }) {
  return <div className="max-h-[600px] space-y-3 overflow-y-auto pr-1">{script.scenes.map((scene) => { const timing = timeline.sceneTimings.find((item) => item.sceneId === scene.id); const segments = timeline.clips.filter((clip) => clip.sceneId === scene.id); return <article key={scene.id} className="rounded-xl border border-white/[0.07] bg-black/10 p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-violet-300">Scene {scene.order} · {scene.section}</p><p className="mt-2 text-sm leading-5 text-zinc-300">{scene.narration}</p></div><span className="shrink-0 text-xs text-zinc-500">{timing?.durationSeconds.toFixed(1)}s</span></div><div className="mt-3 flex flex-wrap gap-1">{scene.visualKeywords.map((keyword) => <span key={keyword} className="rounded-full bg-white/[0.04] px-2 py-1 text-[10px] text-zinc-500">{keyword}</span>)}</div><p className="mt-3 text-xs text-zinc-600">{segments.map((segment) => projectClips.find((clip) => clip.id === segment.projectClipId)?.displayName ?? "Missing media").join(" → ")}</p><Button type="button" variant="ghost" className="mt-2" onClick={() => onRegenerate(scene.id)}><RefreshCcw className="size-4" />Regenerate scene layout</Button></article>; })}</div>;
}
