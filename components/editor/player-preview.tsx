"use client";

import { Player } from "@remotion/player";

import { TimelineComposition, type TimelineCompositionProps } from "@/components/remotion/timeline-composition";

export function PlayerPreview(input: Omit<TimelineCompositionProps, "mediaBaseUrl">) {
  const props: TimelineCompositionProps = { ...input, mediaBaseUrl: "" };
  return <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl shadow-black/50" style={{ aspectRatio: "9 / 16" }}><Player component={TimelineComposition} inputProps={props} durationInFrames={Math.max(1, Math.round(props.timeline.durationSeconds * props.timeline.fps))} compositionWidth={1080} compositionHeight={1920} fps={props.timeline.fps} controls showVolumeControls allowFullscreen clickToPlay doubleClickToFullscreen spaceKeyToPlayOrPause showPlaybackRateControl={[0.75, 1, 1.25]} initiallyShowControls acknowledgeRemotionLicense errorFallback={({ error }) => <div className="flex size-full items-center justify-center bg-zinc-950 p-8 text-center text-sm text-rose-200" role="alert">Preview media could not be loaded: {error.message}</div>} style={{ width: "100%", height: "100%" }} /></div>;
}
