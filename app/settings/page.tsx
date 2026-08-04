import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { YouTubeConnection } from "@/components/youtube/youtube-connection";
export const metadata: Metadata = { title: "Settings" };
export default function SettingsPage() { return <AppShell eyebrow="Local settings" title="Settings"><div className="mx-auto max-w-4xl px-4 py-8 sm:px-8"><section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-red-300">Publishing</p><h2 className="mt-2 text-xl font-semibold text-white">YouTube connection</h2><p className="mt-2 mb-6 text-sm leading-6 text-zinc-500">Credentials and encrypted refresh tokens stay on this local server. Disconnecting removes the local token but does not change uploaded videos.</p><YouTubeConnection /></section></div></AppShell>; }
