"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Lightbulb } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { createProject as createProjectState } from "@/lib/projects/project-state";
import { saveProject } from "@/lib/projects/project-storage";

const projectSchema = z.object({ prompt: z.string().trim().min(10, "Add a little more detail to your idea.").max(300, "Keep your idea under 300 characters.") });
type ProjectForm = z.infer<typeof projectSchema>;

export function CreateProjectForm() {
  const router = useRouter();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ProjectForm>({ resolver: zodResolver(projectSchema), defaultValues: { prompt: "" } });

  function createProject(values: ProjectForm) {
    const id = crypto.randomUUID();
    const project = createProjectState(id, values.prompt);
    saveProject(project);
    router.push(`/project/${id}`);
  }

  return (
    <form onSubmit={handleSubmit(createProject)} className="mt-8">
      <label htmlFor="prompt" className="sr-only">What would you like to create?</label>
      <div className="rounded-2xl border border-white/10 bg-[#0d0e13] p-2 shadow-2xl shadow-black/20 focus-within:border-violet-400/40">
        <textarea id="prompt" rows={4} maxLength={300} placeholder="Top 5 trending famous people right now" className="w-full resize-none bg-transparent px-4 py-3 text-base leading-7 text-zinc-100 outline-none placeholder:text-zinc-600" aria-invalid={Boolean(errors.prompt)} aria-describedby={errors.prompt ? "prompt-error" : undefined} {...register("prompt")} />
        <div className="flex items-center justify-between border-t border-white/[0.07] px-2 pt-2">
          <span className="hidden items-center gap-2 px-2 text-xs text-zinc-600 sm:flex"><Lightbulb className="size-3.5" />Be specific for better story ideas</span>
          <Button type="submit" className="ml-auto h-10 rounded-xl px-4" disabled={isSubmitting}>Start creating<ArrowRight className="size-4" /></Button>
        </div>
      </div>
      {errors.prompt && <p id="prompt-error" className="mt-2 text-sm text-rose-400">{errors.prompt.message}</p>}
    </form>
  );
}
