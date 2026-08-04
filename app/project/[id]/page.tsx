import type { Metadata } from "next";

import { AppShell } from "@/components/layout/app-shell";
import { ProjectWorkspace } from "@/components/project/project-workspace";

export const metadata: Metadata = { title: "Project workspace" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AppShell eyebrow="Project" title={id === "demo" ? "Untitled story" : id}><ProjectWorkspace projectId={id} /></AppShell>;
}
