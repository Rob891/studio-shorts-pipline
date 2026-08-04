import { z } from "zod";
import { draftTimelineSchema } from "@/lib/schemas/draft-timeline";
import { projectClipSchema } from "@/lib/schemas/project-clip";
export const renderCompositionPropsSchema = z.object({ timeline: draftTimelineSchema, projectClips: z.array(projectClipSchema), narrationUrl: z.string().regex(/^\/api\/voice\/audio\/[A-Za-z0-9_-]+\/narration-[a-f0-9]{12}\.wav$/), mediaBaseUrl: z.union([z.literal(""), z.string().url()]) });
export type RenderCompositionProps = z.infer<typeof renderCompositionPropsSchema>;
