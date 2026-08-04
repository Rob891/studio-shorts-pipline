import { CircleCheck, CircleDashed, CircleX } from "lucide-react";

export type VoiceServiceState = "checking" | "ready" | "unavailable";

export function VoiceServiceStatus({ state }: { state: VoiceServiceState }) {
  const content = state === "ready" ? { icon: CircleCheck, label: "Kokoro ready", style: "text-emerald-300" } : state === "unavailable" ? { icon: CircleX, label: "Kokoro unavailable", style: "text-rose-300" } : { icon: CircleDashed, label: "Checking local service", style: "text-zinc-500" };
  const Icon = content.icon;
  return <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${content.style}`} role="status"><Icon className={`size-3.5 ${state === "checking" ? "animate-spin" : ""}`} />{content.label}</span>;
}
