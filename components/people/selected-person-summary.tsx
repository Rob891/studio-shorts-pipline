import { ArrowRight, CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { FamousPerson } from "@/lib/schemas/famous-person";

export function SelectedPersonSummary({ person, onContinue }: { person: FamousPerson; onContinue: () => void }) {
  return (
    <aside className="flex flex-col gap-4 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.06] p-5 sm:flex-row sm:items-center sm:justify-between" aria-live="polite">
      <div className="flex gap-3"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-300" /><div><p className="text-sm font-semibold text-white">{person.name} is saved to this project</p><p className="mt-1 text-sm text-zinc-400">You can change your selection below or continue to develop story ideas.</p></div></div>
      <Button type="button" variant="outline" className="shrink-0" onClick={onContinue}>Continue to story<ArrowRight className="size-4" /></Button>
    </aside>
  );
}
