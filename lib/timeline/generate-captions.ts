import type { CaptionSegment, CaptionStyle, CaptionWord, SceneTiming } from "@/lib/schemas/draft-timeline";

export const defaultCaptionStyle: CaptionStyle = { preset: "bold", enabled: true, fontSize: 64, fontWeight: 800, maximumWords: 5, verticalPosition: 72, textAlign: "center", textTransform: "none", backgroundVisible: true, shadowVisible: true, highlightMode: "current-word" };
const round = (value: number) => Math.round(value * 1_000_000) / 1_000_000;

export function generateCaptions(narration: string, duration: number, scenes: SceneTiming[], maximumWords = 5): CaptionSegment[] {
  const tokens = narration.trim().split(/\s+/).filter(Boolean); if (!tokens.length) throw new Error("Narration text is required for captions.");
  const unit = duration / tokens.length;
  const words: CaptionWord[] = tokens.map((text, index) => ({ id: `word-${index + 1}`, text, startTimeSeconds: round(index * unit), endTimeSeconds: round(index === tokens.length - 1 ? duration : (index + 1) * unit) }));
  const result: CaptionSegment[] = []; let cursor = 0;
  while (cursor < words.length) {
    let size = Math.min(maximumWords, words.length - cursor);
    for (let candidate = 3; candidate < size; candidate++) if (/[.!?,;:]$/.test(words[cursor + candidate - 1].text)) { size = candidate; break; }
    const group = words.slice(cursor, cursor + size); const midpoint = (group[0].startTimeSeconds + group.at(-1)!.endTimeSeconds) / 2;
    const text = group.map((word) => word.text).join(" ");
    result.push({ id: `caption-${result.length + 1}`, sceneId: scenes.find((scene) => midpoint >= scene.startTimeSeconds && midpoint < scene.endTimeSeconds)?.sceneId ?? scenes.at(-1)?.sceneId ?? null, text, generatedText: text, startTimeSeconds: group[0].startTimeSeconds, endTimeSeconds: group.at(-1)!.endTimeSeconds, words: group }); cursor += size;
  }
  return result;
}

export function splitCaption(captions: CaptionSegment[], captionId: string): CaptionSegment[] {
  const index = captions.findIndex((caption) => caption.id === captionId); if (index < 0 || captions[index].words.length < 2) return captions;
  const caption = captions[index]; const splitAt = Math.ceil(caption.words.length / 2); const halves = [caption.words.slice(0, splitAt), caption.words.slice(splitAt)];
  const replacements = halves.map((group, half) => ({ ...caption, id: `${caption.id}-${half + 1}`, text: group.map((word) => word.text).join(" "), generatedText: group.map((word) => word.text).join(" "), startTimeSeconds: group[0].startTimeSeconds, endTimeSeconds: group.at(-1)!.endTimeSeconds, words: group }));
  return [...captions.slice(0, index), ...replacements, ...captions.slice(index + 1)];
}

export function mergeCaptionWithNext(captions: CaptionSegment[], captionId: string): CaptionSegment[] {
  const index = captions.findIndex((caption) => caption.id === captionId); if (index < 0 || index === captions.length - 1) return captions;
  const current = captions[index]; const next = captions[index + 1]; const mergedWords = [...current.words, ...next.words]; const merged = { ...current, text: mergedWords.map((word) => word.text).join(" "), generatedText: `${current.generatedText} ${next.generatedText}`, endTimeSeconds: next.endTimeSeconds, words: mergedWords };
  return [...captions.slice(0, index), merged, ...captions.slice(index + 2)];
}
