import { z } from "zod";

import { famousPersonSchema } from "@/lib/schemas/famous-person";
import { storyIdeaSchema } from "@/lib/schemas/story-idea";
import { countWords, estimateNarrationDuration, generatedScriptSchema } from "@/lib/schemas/generated-script";
import { generatedNarrationSchema, voiceSettingsSchema } from "@/lib/schemas/generated-narration";
import { projectClipSchema } from "@/lib/schemas/project-clip";
import { draftTimelineSchema } from "@/lib/schemas/draft-timeline";
import { renderJobSummarySchema } from "@/lib/schemas/render-job";
import { exportPresetIds, projectNameSchema, projectThumbnailSchema } from "@/lib/schemas/project-management";
import type { FamousPerson } from "@/lib/schemas/famous-person";
import type { ViralStoryProject } from "@/types/project";

const projectSchema = z.object({
  id: z.string().min(1),
  name: projectNameSchema,
  originalPrompt: z.string().trim().min(1).max(300),
  people: z.array(famousPersonSchema).default([]),
  selectedPerson: famousPersonSchema.nullable().default(null),
  peopleGeneratedAt: z.string().datetime().nullable().default(null),
  peopleSource: z.enum(["mock", "gemini"]).nullable().default(null),
  stories: z.array(storyIdeaSchema).default([]),
  selectedStory: storyIdeaSchema.nullable().default(null),
  storiesGeneratedAt: z.string().datetime().nullable().default(null),
  storiesSource: z.enum(["mock", "gemini"]).nullable().default(null),
  script: generatedScriptSchema.nullable().default(null),
  scriptDraft: z.string().nullable().default(null),
  scriptGeneratedAt: z.string().datetime().nullable().default(null),
  narration: generatedNarrationSchema.nullable().default(null),
  voiceSettings: voiceSettingsSchema.default({ voiceId: "af_heart", speed: 1 }),
  narrationGeneratedAt: z.string().datetime().nullable().default(null),
  clips: z.array(projectClipSchema).max(50).default([]),
  clipsUpdatedAt: z.string().datetime().nullable().default(null),
  draftTimeline: draftTimelineSchema.nullable().default(null),
  draftTimelineSavedAt: z.string().datetime().nullable().default(null),
  renderJobs: z.array(renderJobSummarySchema).default([]),
  lastCompletedRenderId: z.string().uuid().nullable().default(null),
  rendersUpdatedAt: z.string().datetime().nullable().default(null),
  preferredExportPresetId: z.enum(exportPresetIds).default("standard"),
  thumbnail: projectThumbnailSchema.nullable().default(null),
  thumbnailGeneratedAt: z.string().datetime().nullable().default(null),
  storageUsageCachedAt: z.string().datetime().nullable().default(null),
  backupFormatVersion: z.literal(1).default(1),
  status: z.enum(["created", "people-generated", "person-selected", "stories-generated", "story-selected", "script-generated", "script-saved", "voice-generated", "clips-added", "timeline-generated", "timeline-saved", "render-completed"]).default("created"),
  currentStep: z.number().int().min(1).max(8).default(1),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export function createProject(id: string, originalPrompt: string): ViralStoryProject {
  const now = new Date().toISOString();
  return projectSchema.parse({ id, name: originalPrompt.slice(0, 100), originalPrompt, createdAt: now, updatedAt: now });
}

export function parseStoredProject(value: unknown, expectedId?: string): ViralStoryProject | null {
  if (!value || typeof value !== "object") return null;
  const legacy = value as Record<string, unknown>;
  const id = typeof legacy.id === "string" ? legacy.id : expectedId;
  const prompt = typeof legacy.originalPrompt === "string" ? legacy.originalPrompt : legacy.prompt;
  const createdAt = typeof legacy.createdAt === "string" ? legacy.createdAt : new Date().toISOString();
  const migrated = {
    ...legacy,
    id,
    name: typeof legacy.name === "string" ? legacy.name : typeof prompt === "string" ? prompt.slice(0, 100) : "Untitled project",
    originalPrompt: prompt,
    status: legacy.status === "draft" ? "created" : legacy.status,
    createdAt,
    updatedAt: typeof legacy.updatedAt === "string" ? legacy.updatedAt : createdAt,
  };
  const result = projectSchema.safeParse(migrated);
  return result.success ? result.data : null;
}

export function withGeneratedPeople(project: ViralStoryProject, people: FamousPerson[], generatedAt: string, source: "mock" | "gemini" = "mock"): ViralStoryProject {
  return projectSchema.parse({
    ...project,
    people,
    selectedPerson: null,
    peopleGeneratedAt: generatedAt,
    peopleSource: source,
    stories: [], selectedStory: null, storiesGeneratedAt: null, storiesSource: null,
    script: null, scriptDraft: null, scriptGeneratedAt: null,
    narration: null, narrationGeneratedAt: null,
    status: "people-generated",
    currentStep: 2,
    updatedAt: new Date().toISOString(),
  });
}

export function withSelectedPerson(project: ViralStoryProject, person: FamousPerson): ViralStoryProject {
  return projectSchema.parse({
    ...project,
    selectedPerson: person,
    stories: [],
    selectedStory: null,
    storiesGeneratedAt: null,
    storiesSource: null,
    script: null,
    scriptDraft: null,
    scriptGeneratedAt: null,
    narration: null,
    narrationGeneratedAt: null,
    status: "person-selected",
    currentStep: 2,
    updatedAt: new Date().toISOString(),
  });
}

export function withGeneratedStories(project: ViralStoryProject, stories: import("@/lib/schemas/story-idea").StoryIdea[], generatedAt: string, source: "mock" | "gemini" = "mock"): ViralStoryProject {
  return projectSchema.parse({ ...project, stories, selectedStory: null, storiesGeneratedAt: generatedAt, storiesSource: source, script: null, scriptDraft: null, scriptGeneratedAt: null, narration: null, narrationGeneratedAt: null, status: "stories-generated", currentStep: 3, updatedAt: new Date().toISOString() });
}

export function withSelectedStory(project: ViralStoryProject, story: import("@/lib/schemas/story-idea").StoryIdea): ViralStoryProject {
  return projectSchema.parse({ ...project, selectedStory: story, script: null, scriptDraft: null, scriptGeneratedAt: null, narration: null, narrationGeneratedAt: null, status: "story-selected", currentStep: 3, updatedAt: new Date().toISOString() });
}

export function withGeneratedScript(project: ViralStoryProject, script: import("@/lib/schemas/generated-script").GeneratedScript): ViralStoryProject {
  return projectSchema.parse({ ...project, script, scriptDraft: script.fullNarration, scriptGeneratedAt: script.generatedAt, status: "script-generated", currentStep: 4, updatedAt: new Date().toISOString() });
}

export function withSavedScript(project: ViralStoryProject, narration: string): ViralStoryProject {
  if (!project.script) return project;
  const wordCount = countWords(narration);
  const script = { ...project.script, fullNarration: narration.trim(), wordCount, estimatedDurationSeconds: estimateNarrationDuration(wordCount) };
  return projectSchema.parse({ ...project, script, scriptDraft: narration.trim(), status: "script-saved", currentStep: 4, updatedAt: new Date().toISOString() });
}

export function withVoiceSettings(project: ViralStoryProject, voiceSettings: import("@/lib/schemas/generated-narration").VoiceSettings): ViralStoryProject {
  return projectSchema.parse({ ...project, voiceSettings, updatedAt: new Date().toISOString() });
}

export function withGeneratedNarration(project: ViralStoryProject, narration: import("@/lib/schemas/generated-narration").GeneratedNarration): ViralStoryProject {
  return projectSchema.parse({ ...project, narration, voiceSettings: { voiceId: narration.voiceId, speed: narration.speed }, narrationGeneratedAt: narration.generatedAt, status: project.clips.length ? "clips-added" : "voice-generated", currentStep: project.clips.length ? 6 : 5, updatedAt: new Date().toISOString() });
}

export function withoutNarration(project: ViralStoryProject): ViralStoryProject {
  return projectSchema.parse({ ...project, narration: null, narrationGeneratedAt: null, status: project.script ? "script-saved" : "story-selected", currentStep: project.script ? 4 : 3, updatedAt: new Date().toISOString() });
}

export function isNarrationCurrent(project: ViralStoryProject): boolean {
  return Boolean(project.narration && project.script && project.narration.scriptId === project.script.id && project.narration.scriptSnapshot === project.script.fullNarration);
}

export function withClips(project: ViralStoryProject, clips: import("@/lib/schemas/project-clip").ProjectClip[]): ViralStoryProject {
  if (JSON.stringify(project.clips) === JSON.stringify(clips)) return project;
  const now = new Date().toISOString();
  const voiceCurrent = isNarrationCurrent(project);
  const referenced = new Set(project.draftTimeline?.clips.map((clip) => clip.projectClipId) ?? []);
  const previousAssignments = new Map(project.clips.map((clip) => [clip.id, clip.assignedSceneId]));
  const currentIds = new Set(clips.map((clip) => clip.id));
  const timelineAffected = Boolean(project.draftTimeline && ([...referenced].some((id) => !currentIds.has(id)) || clips.some((clip) => referenced.has(clip.id) && previousAssignments.get(clip.id) !== clip.assignedSceneId)));
  const status = timelineAffected ? "timeline-generated" : project.draftTimeline ? project.status : voiceCurrent ? (clips.length ? "clips-added" : "voice-generated") : project.status;
  return projectSchema.parse({ ...project, clips, clipsUpdatedAt: now, draftTimelineSavedAt: timelineAffected ? null : project.draftTimelineSavedAt, status, currentStep: project.draftTimeline ? 7 : voiceCurrent ? (clips.length ? 6 : 5) : project.currentStep, updatedAt: now });
}

export function withGeneratedTimeline(project: ViralStoryProject, draftTimeline: import("@/lib/schemas/draft-timeline").DraftTimeline): ViralStoryProject {
  return projectSchema.parse({ ...project, draftTimeline, draftTimelineSavedAt: null, status: "timeline-generated", currentStep: 7, updatedAt: new Date().toISOString() });
}

export function withEditedTimeline(project: ViralStoryProject, draftTimeline: import("@/lib/schemas/draft-timeline").DraftTimeline): ViralStoryProject {
  return projectSchema.parse({ ...project, draftTimeline: { ...draftTimeline, updatedAt: new Date().toISOString() }, draftTimelineSavedAt: null, status: "timeline-generated", currentStep: 7, updatedAt: new Date().toISOString() });
}

export function withSavedTimeline(project: ViralStoryProject, draftTimeline: import("@/lib/schemas/draft-timeline").DraftTimeline): ViralStoryProject {
  const now = new Date().toISOString();
  return projectSchema.parse({ ...project, draftTimeline: { ...draftTimeline, updatedAt: now }, draftTimelineSavedAt: now, status: "timeline-saved", currentStep: 7, updatedAt: now });
}

export function withRenderJobs(project: ViralStoryProject, renderJobs: import("@/lib/schemas/render-job").RenderJobSummary[]): ViralStoryProject {
  const now = new Date().toISOString();
  const completed = renderJobs.find((job) => job.status === "completed");
  const currentCompleted = renderJobs.some((job) => job.status === "completed" && project.draftTimeline && job.timelineId === project.draftTimeline.id && job.timelineUpdatedAt === project.draftTimeline.updatedAt);
  return projectSchema.parse({
    ...project,
    renderJobs,
    lastCompletedRenderId: completed?.id ?? null,
    rendersUpdatedAt: now,
    status: currentCompleted ? "render-completed" : project.status === "render-completed" ? "timeline-saved" : project.status,
    currentStep: currentCompleted ? 8 : project.currentStep,
    updatedAt: now,
  });
}
