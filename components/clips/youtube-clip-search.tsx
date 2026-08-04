"use client";

/* YouTube thumbnails are served from several CDN hostnames. */
/* eslint-disable @next/next/no-img-element */

import { CirclePlay, Download, ExternalLink, LoaderCircle, Search, ShieldCheck } from "lucide-react";
import { FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";

type YouTubeVideo = {
  videoId: string;
  title: string;
  channel: string;
  duration: string | null;
  published: string | null;
  thumbnailUrl: string | null;
  youtubeUrl: string;
  license: "creativeCommon" | "youtube";
  downloadable: boolean;
};

function message(value: unknown, fallback: string) {
  if (typeof value === "object" && value && "error" in value && typeof value.error === "object" && value.error && "message" in value.error && typeof value.error.message === "string") return value.error.message;
  return fallback;
}

export function YouTubeClipSearch({ projectId, initialQuery, onImported }: { projectId: string; initialQuery: string; onImported: () => Promise<void> }) {
  const [query, setQuery] = useState(initialQuery);
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [searching, setSearching] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  async function search(event: FormEvent) {
    event.preventDefault();
    if (query.trim().length < 2) return;
    setSearching(true); setError(null); setNotice(null); setSearched(true);
    try {
      const response = await fetch(`/api/clips/youtube/search?${new URLSearchParams({ q: query.trim() })}`, { cache: "no-store" });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(message(body, "YouTube search failed."));
      const result = body as { videos?: YouTubeVideo[] };
      setVideos(Array.isArray(result.videos) ? result.videos : []);
    } catch (caught) { setVideos([]); setError(caught instanceof Error ? caught.message : "YouTube search failed."); }
    finally { setSearching(false); }
  }

  async function download(video: YouTubeVideo) {
    if (!rightsConfirmed || downloading) return;
    setDownloading(video.videoId); setError(null); setNotice(null);
    try {
      const response = await fetch("/api/clips/youtube/download", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId, videoId: video.videoId, rightsConfirmed: true }) });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(message(body, "The video could not be downloaded."));
      await onImported(); setNotice(`“${video.title}” was added to this project’s clips.`);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "The video could not be downloaded."); }
    finally { setDownloading(null); }
  }

  return <div className="mt-5 rounded-2xl border border-white/[0.08] bg-[#0d0e13] p-5">
    <div className="flex items-start gap-3"><div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-300"><CirclePlay className="size-5" /></div><div><h3 className="font-semibold text-white">Find real footage on YouTube</h3><p className="mt-1 text-sm leading-6 text-zinc-500">Search standard-license YouTube videos with FIFA, EA FC, eFootball, career-mode, and other gameplay results filtered out.</p></div></div>
    <form onSubmit={(event) => void search(event)} className="mt-5 flex flex-col gap-3 sm:flex-row"><label className="relative flex-1"><span className="sr-only">YouTube search</span><Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-zinc-600" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search for relevant footage" className="h-11 w-full rounded-lg border border-white/10 bg-black/30 pl-10 pr-3 text-sm text-white outline-none transition placeholder:text-zinc-700 focus:border-violet-400/50" /></label><Button type="submit" disabled={searching || downloading !== null || query.trim().length < 2}>{searching ? <LoaderCircle className="size-4 animate-spin" /> : <Search className="size-4" />}Search</Button></form>
    {videos.length > 0 && <label className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.04] p-3 text-sm leading-5 text-zinc-300"><input type="checkbox" checked={rightsConfirmed} onChange={(event) => setRightsConfirmed(event.target.checked)} className="mt-1 accent-emerald-500" /><ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-300" /><span>I confirm that I own this footage or have permission to download and reuse it.</span></label>}
    {error && <p className="mt-4 rounded-lg border border-rose-400/20 bg-rose-400/[0.05] p-3 text-sm text-rose-200" role="alert">{error}</p>}
    {notice && <p className="mt-4 rounded-lg border border-emerald-400/20 bg-emerald-400/[0.05] p-3 text-sm text-emerald-200" role="status">{notice}</p>}
    {!searching && searched && !error && videos.length === 0 && <p className="mt-4 text-sm text-zinc-500">No matching videos found.</p>}
    {videos.length > 0 && <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{videos.map((video) => <article key={video.videoId} className="overflow-hidden rounded-xl border border-white/[0.07] bg-black/20">{video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" className="aspect-video w-full object-cover" /> : <div className="flex aspect-video items-center justify-center bg-black/30"><CirclePlay className="size-7 text-zinc-700" /></div>}<div className="p-4"><h4 className="line-clamp-2 text-sm font-semibold leading-5 text-zinc-100">{video.title}</h4><p className="mt-1 truncate text-xs text-zinc-500">{video.channel}</p><p className="mt-2 text-[11px] text-zinc-600">{[video.duration, video.published ? new Date(video.published).toLocaleDateString() : null, "Standard YouTube license", !video.downloadable ? "Import unavailable" : null].filter(Boolean).join(" · ")}</p><div className="mt-4 flex items-center justify-between gap-3"><a href={video.youtubeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 hover:text-violet-200">Review <ExternalLink className="size-3.5" /></a><Button type="button" size="default" disabled={!video.downloadable || !rightsConfirmed || downloading !== null} onClick={() => void download(video)}>{downloading === video.videoId ? <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />}{downloading === video.videoId ? "Downloading…" : video.downloadable ? "Add to clips" : "Unavailable"}</Button></div></div></article>)}</div>}
  </div>;
}
