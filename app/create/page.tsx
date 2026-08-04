import type { Metadata } from "next";
import { WandSparkles } from "lucide-react";

import { AppShell } from "@/components/layout/app-shell";
import { CreateProjectForm } from "@/components/project/create-project-form";
import { ProgressSteps } from "@/components/project/progress-steps";

export const metadata: Metadata = { title: "Create project" };

export default function CreateProjectPage() {
  return (
    <AppShell eyebrow="New project" title="Create a story">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8 sm:py-12">
        <ProgressSteps />
        <section className="mx-auto mt-16 max-w-2xl sm:mt-24">
          <div className="flex size-11 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-500/10 text-violet-300"><WandSparkles className="size-5" /></div>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-violet-300">Start with an idea</p>
          <h2 className="mt-3 text-balance text-3xl font-semibold tracking-[-0.035em] text-white sm:text-5xl">What would you like to create?</h2>
          <p className="mt-4 max-w-lg text-sm leading-6 text-zinc-500 sm:text-base">Describe the kind of famous-person story you want to turn into a short video.</p>
          <CreateProjectForm />
        </section>
      </div>
    </AppShell>
  );
}
