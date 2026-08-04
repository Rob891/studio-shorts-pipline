import type { ViralStoryProject } from "@/types/project";
import { isNarrationCurrent } from "@/lib/projects/project-state";
import { isTimelineCurrent } from "@/lib/timeline/timeline-validation";

export function getProjectProgress(project: ViralStoryProject) {
  if (project.selectedStory) {
    if (["script-saved", "voice-generated", "clips-added", "timeline-generated", "timeline-saved"].includes(project.status)) {
      if (!isNarrationCurrent(project)) return { activeStep: 4, completedThrough: 3 };
      if (project.clips.length) {
        if (["timeline-saved", "render-completed"].includes(project.status) && project.draftTimelineSavedAt && isTimelineCurrent(project)) {
          const hasCurrentRender = project.renderJobs.some((job) => job.status === "completed" && job.timelineId === project.draftTimeline?.id && job.timelineUpdatedAt === project.draftTimeline.updatedAt);
          return hasCurrentRender ? { activeStep: 7, completedThrough: 7 } : { activeStep: 7, completedThrough: 6 };
        }
        return { activeStep: 6, completedThrough: 5 };
      }
      return { activeStep: 5, completedThrough: 4 };
    }
    return { activeStep: 3, completedThrough: 2 };
  }
  if (project.selectedPerson) {
    return { activeStep: 2, completedThrough: project.selectedStory ? 2 : 1 };
  }
  return {
    activeStep: 1,
    completedThrough: project.selectedPerson ? 1 : 0,
  };
}
