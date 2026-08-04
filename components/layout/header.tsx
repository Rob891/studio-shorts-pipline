import Link from "next/link";
import { Bell, Clapperboard, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";

export function Header({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-white/[0.07] bg-[#08090c]/80 px-4 backdrop-blur-xl sm:px-8">
      <div className="flex items-center gap-3">
        <Link href="/" className="flex size-9 items-center justify-center rounded-xl bg-violet-500 text-white md:hidden" aria-label="Home"><Clapperboard className="size-5" /></Link>
        <div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-600">{eyebrow}</p><h1 className="text-lg font-semibold tracking-tight text-zinc-100">{title}</h1></div>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="Notifications"><Bell className="size-[18px]" /></Button>
        <Button asChild className="hidden sm:inline-flex"><Link href="/create"><Plus className="size-4" />New project</Link></Button>
      </div>
    </header>
  );
}
