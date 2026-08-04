import { Clapperboard, Eye, Type } from "lucide-react";

import type { ScriptScene } from "@/lib/schemas/generated-script";

export function ScriptScenes({ scenes }: { scenes: ScriptScene[] }) {
  return (
    <section aria-labelledby="scene-breakdown-title">
      <div className="mb-4 flex items-center gap-2"><Clapperboard className="size-4 text-violet-300" /><h3 id="scene-breakdown-title" className="text-sm font-semibold text-zinc-200">Scene breakdown</h3></div>
      <div className="space-y-3">{scenes.map((scene) => <article key={scene.id} className="rounded-xl border border-white/[0.07] bg-black/20 p-4"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><span className="font-mono text-[10px] text-violet-300/70">0{scene.order}</span><span className="text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-500">{scene.section.replace("-", " ")}</span></div><span className="text-[10px] text-zinc-600">~{Math.round(scene.estimatedDurationSeconds)}s</span></div><p className="mt-3 text-sm leading-6 text-zinc-300">{scene.narration}</p><div className="mt-4 flex flex-wrap gap-1.5"><Eye className="mr-1 mt-1 size-3 text-zinc-600" />{scene.visualKeywords.map((keyword) => <span key={keyword} className="rounded-md border border-white/[0.06] px-2 py-1 text-[10px] text-zinc-600">{keyword}</span>)}</div>{scene.onScreenText && <p className="mt-3 flex items-center gap-2 text-xs text-zinc-500"><Type className="size-3" /><span className="text-zinc-600">On-screen:</span> {scene.onScreenText}</p>}</article>)}</div>
    </section>
  );
}
