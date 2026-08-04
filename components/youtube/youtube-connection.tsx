"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, LoaderCircle, Unplug, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { YouTubeChannel } from "@/lib/schemas/youtube";

export type ConnectionState = { connected: boolean; channel: YouTubeChannel | null; connectedAt: string | null; error?: { message: string } };
export function YouTubeConnection({ onChange }: { onChange?: (state: ConnectionState) => void }) {
  const [state, setState] = useState<ConnectionState | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => { void fetch("/api/youtube/connection", { cache: "no-store" }).then(async (response) => ({ response, body: await response.json() })).then(({ body }) => { setState(body); onChange?.(body); }).catch(() => setState({ connected: false, channel: null, connectedAt: null, error: { message: "Connection status is unavailable." } })); }, [onChange]);
  async function disconnect() { if (!window.confirm("Disconnect YouTube and delete the encrypted local refresh token? Existing YouTube videos will not be changed.")) return; setBusy(true); await fetch("/api/youtube/disconnect", { method: "POST" }); const next = { connected: false, channel: null, connectedAt: null }; setState(next); onChange?.(next); setBusy(false); }
  if (!state) return <div className="flex items-center gap-2 text-sm text-zinc-500" role="status"><LoaderCircle className="size-4 animate-spin" />Checking YouTube connection…</div>;
  if (!state.connected || !state.channel) return <div><div className="flex items-center gap-3"><span className="rounded-xl bg-red-500/10 p-3 text-red-300"><Video className="size-5" /></span><div><p className="font-semibold text-white">YouTube is not connected</p><p className="text-sm text-zinc-500">Connect one local channel to publish completed renders manually.</p></div></div>{state.error && <p className="mt-3 text-sm text-amber-300" role="alert">{state.error.message}</p>}<Button className="mt-4" asChild><a href="/api/youtube/oauth/start">Connect YouTube</a></Button></div>;
  return <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div className="flex items-center gap-3">{state.channel.thumbnailUrl ? <span aria-hidden="true" className="size-11 rounded-full bg-cover bg-center" style={{ backgroundImage: `url(${state.channel.thumbnailUrl})` }} /> : <span className="rounded-full bg-red-500/10 p-3 text-red-300"><Video className="size-5" /></span>}<div><p className="flex items-center gap-2 font-semibold text-white"><CheckCircle2 className="size-4 text-emerald-300" />{state.channel.name}</p><p className="text-xs text-zinc-500">Channel ID {state.channel.id}</p></div></div><Button variant="outline" onClick={disconnect} disabled={busy}><Unplug className="size-4" />Disconnect</Button></div>;
}
