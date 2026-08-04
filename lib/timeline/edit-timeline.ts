import type { CaptionSegment, DraftTimeline, TimelineClip } from "@/lib/schemas/draft-timeline";

const round = (value: number) => Math.round(value * 1_000_000) / 1_000_000;

export function replaceTimelineClip(timeline: DraftTimeline, segmentId: string, updates: Partial<TimelineClip>): DraftTimeline {
  return { ...timeline, clips: timeline.clips.map((clip) => clip.id === segmentId ? { ...clip, ...updates } : clip), updatedAt: new Date().toISOString() };
}

export function moveTimelineClip(timeline: DraftTimeline, segmentId: string, direction: -1 | 1): DraftTimeline {
  const selected = timeline.clips.find((clip) => clip.id === segmentId); if (!selected) return timeline;
  const scene = timeline.clips.filter((clip) => clip.sceneId === selected.sceneId).sort((a, b) => a.order - b.order); const index = scene.findIndex((clip) => clip.id === segmentId); const target = index + direction; if (target < 0 || target >= scene.length) return timeline;
  [scene[index], scene[target]] = [scene[target], scene[index]]; const timing = timeline.sceneTimings.find((item) => item.sceneId === selected.sceneId)!; let cursor = timing.startTimeSeconds;
  const normalized = scene.map((clip, order) => { const result = { ...clip, order: order + 1, startTimeSeconds: round(cursor) }; cursor += clip.durationSeconds; return result; }); const replacements = new Map(normalized.map((clip) => [clip.id, clip]));
  return { ...timeline, clips: timeline.clips.map((clip) => replacements.get(clip.id) ?? clip), updatedAt: new Date().toISOString() };
}

export function resetTimelineClip(timeline: DraftTimeline, segmentId: string, baseline: DraftTimeline | null): DraftTimeline {
  const original = baseline?.clips.find((clip) => clip.id === segmentId);
  if (original) return { ...timeline, clips: timeline.clips.map((clip) => clip.id === segmentId ? original : clip), updatedAt: new Date().toISOString() };
  return replaceTimelineClip(timeline, segmentId, { sourceStartSeconds: 0, fit: "cover", positionX: 0, positionY: 0, scale: 1, muted: true, transition: "cut", transitionDurationSeconds: 0 });
}

export function retimeCaptionText(caption: CaptionSegment, text: string): CaptionSegment {
  const tokens = text.trim().split(/\s+/).filter(Boolean); if (!tokens.length) return caption; const duration = caption.endTimeSeconds - caption.startTimeSeconds; const unit = duration / tokens.length;
  return { ...caption, text: tokens.join(" "), words: tokens.map((word, index) => ({ id: `${caption.id}-word-${index + 1}`, text: word, startTimeSeconds: round(caption.startTimeSeconds + index * unit), endTimeSeconds: round(index === tokens.length - 1 ? caption.endTimeSeconds : caption.startTimeSeconds + (index + 1) * unit) })) };
}
