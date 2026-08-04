import { LockKeyhole, Share2 } from "lucide-react";

const sections = [
  { title: "Export", description: "Prepare your finished story to publish.", icon: Share2 },
];

export function ProjectPlaceholders() {
  return <div className="grid gap-3">{sections.map(({ title, description, icon: Icon }) => <article key={title} className="rounded-2xl border border-white/[0.07] bg-[#0d0e13]/70 p-5 opacity-75"><div className="flex items-start justify-between"><span className="flex size-10 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-zinc-600"><Icon className="size-[18px]" /></span><LockKeyhole className="size-3.5 text-zinc-700" /></div><h3 className="mt-7 text-base font-semibold text-zinc-300">{title}</h3><p className="mt-1.5 text-sm leading-5 text-zinc-600">{description}</p><p className="mt-5 border-t border-white/[0.06] pt-4 text-xs font-medium text-zinc-500">Final rendering and downloads remain locked.</p></article>)}</div>;
}
