import { z } from "zod";

export const captionStyleSchema = z.object({
  preset: z.enum(["clean", "bold", "minimal", "high-contrast"]),
  enabled: z.boolean(),
  fontSize: z.number().int().min(32).max(120),
  fontWeight: z.number().int().min(400).max(900),
  maximumWords: z.number().int().min(3).max(7),
  verticalPosition: z.number().min(10).max(90),
  textAlign: z.enum(["left", "center", "right"]),
  textTransform: z.enum(["none", "uppercase"]),
  backgroundVisible: z.boolean(),
  shadowVisible: z.boolean(),
  highlightMode: z.enum(["none", "current-word"]),
});

export const captionWordSchema = z.object({ id: z.string().min(1), text: z.string().min(1), startTimeSeconds: z.number().nonnegative(), endTimeSeconds: z.number().positive() }).refine((word) => word.endTimeSeconds > word.startTimeSeconds, "Caption words need positive duration.");
export const captionSegmentSchema = z.object({ id: z.string().min(1), sceneId: z.string().nullable(), text: z.string().min(1).max(300), generatedText: z.string().min(1).max(300), startTimeSeconds: z.number().nonnegative(), endTimeSeconds: z.number().positive(), words: z.array(captionWordSchema).min(1).max(12) }).refine((caption) => caption.endTimeSeconds > caption.startTimeSeconds, "Captions need positive duration.");
export const timelineClipSchema = z.object({
  id: z.string().min(1), projectClipId: z.string().uuid(), sceneId: z.string().min(1), order: z.number().int().min(1),
  startTimeSeconds: z.number().nonnegative(), durationSeconds: z.number().positive(), sourceStartSeconds: z.number().nonnegative(), sourceEndSeconds: z.number().positive(),
  fit: z.enum(["cover", "contain"]), positionX: z.number().min(-100).max(100), positionY: z.number().min(-100).max(100), scale: z.number().min(0.5).max(3), muted: z.boolean(),
  transition: z.enum(["cut", "crossfade", "fade-black"]), transitionDurationSeconds: z.number().min(0).max(1),
}).refine((clip) => clip.sourceEndSeconds > clip.sourceStartSeconds, "Source trim needs positive duration.").refine((clip) => clip.transitionDurationSeconds < clip.durationSeconds, "Transitions must be shorter than clips.");
export const sceneTimingSchema = z.object({ sceneId: z.string().min(1), order: z.number().int().min(1), startTimeSeconds: z.number().nonnegative(), durationSeconds: z.number().positive(), endTimeSeconds: z.number().positive() });

export const draftTimelineSchema = z.object({
  id: z.string().uuid(), projectId: z.string().regex(/^[A-Za-z0-9_-]+$/), narrationId: z.string().uuid(), scriptId: z.string().min(1),
  width: z.literal(1080), height: z.literal(1920), fps: z.literal(30), durationSeconds: z.number().positive(),
  sceneTimings: z.array(sceneTimingSchema).min(1), clips: z.array(timelineClipSchema).min(1), captions: z.array(captionSegmentSchema).min(1), captionStyle: captionStyleSchema,
  clipAssignmentSnapshot: z.record(z.string(), z.string().nullable()),
  generatedAt: z.string().datetime(), updatedAt: z.string().datetime(), version: z.number().int().min(1),
}).superRefine((timeline, context) => {
  const epsilon = 0.001;
  timeline.sceneTimings.forEach((scene, index) => {
    if (index && Math.abs(scene.startTimeSeconds - timeline.sceneTimings[index - 1].endTimeSeconds) > epsilon) context.addIssue({ code: "custom", message: "Scene timings must be continuous.", path: ["sceneTimings", index] });
    if (Math.abs(scene.startTimeSeconds + scene.durationSeconds - scene.endTimeSeconds) > epsilon) context.addIssue({ code: "custom", message: "Scene timing is inconsistent.", path: ["sceneTimings", index] });
  });
  if (Math.abs(timeline.sceneTimings.at(-1)!.endTimeSeconds - timeline.durationSeconds) > epsilon) context.addIssue({ code: "custom", message: "Scenes must fill the narration duration.", path: ["sceneTimings"] });
  timeline.captions.forEach((caption, index) => { if (caption.endTimeSeconds > timeline.durationSeconds + epsilon) context.addIssue({ code: "custom", message: "Caption exceeds timeline.", path: ["captions", index] }); if (index && caption.startTimeSeconds < timeline.captions[index - 1].endTimeSeconds - epsilon) context.addIssue({ code: "custom", message: "Captions overlap.", path: ["captions", index] }); });
});

export type CaptionStyle = z.infer<typeof captionStyleSchema>;
export type CaptionWord = z.infer<typeof captionWordSchema>;
export type CaptionSegment = z.infer<typeof captionSegmentSchema>;
export type TimelineClip = z.infer<typeof timelineClipSchema>;
export type SceneTiming = z.infer<typeof sceneTimingSchema>;
export type DraftTimeline = z.infer<typeof draftTimelineSchema>;
