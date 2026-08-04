import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

const steps = ["Idea", "Person", "Story", "Script", "Voice", "Clips", "Edit", "Export"];

export function ProgressSteps({ active = 0, completedThrough = active - 1 }: { active?: number; completedThrough?: number }) {
  return (
    <div className="overflow-x-auto pb-2">
      <ol className="flex min-w-[720px] items-center" aria-label="Project progress">
        {steps.map((step, index) => (
          <li key={step} className={cn("flex items-center", index < steps.length - 1 && "flex-1")}>
            <div className="flex items-center gap-2">
              <span className={cn("flex size-7 items-center justify-center rounded-full border text-[11px] font-semibold", index <= completedThrough ? "border-violet-400 bg-violet-500 text-white" : index === active ? "border-violet-400/60 bg-violet-500/15 text-violet-200" : "border-white/10 bg-white/[0.03] text-zinc-600")}>
                {index <= completedThrough ? <Check className="size-3.5" /> : index + 1}
              </span>
              <span className={cn("text-xs font-medium", index <= completedThrough ? "text-violet-200" : index === active ? "text-zinc-200" : "text-zinc-600")}>{step}</span>
            </div>
            {index < steps.length - 1 && <span className="mx-3 h-px flex-1 bg-white/[0.08]" />}
          </li>
        ))}
      </ol>
    </div>
  );
}
