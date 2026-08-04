"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clapperboard, HardDrive, HelpCircle, LayoutGrid, Plus, Settings } from "lucide-react";

import { cn } from "@/lib/utils";

const primaryLinks = [
  { href: "/", label: "Dashboard", icon: LayoutGrid },
  { href: "/create", label: "New project", icon: Plus },
  { href: "/storage", label: "Storage", icon: HardDrive },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/[0.07] bg-[#0b0c10]/95 px-4 py-5 backdrop-blur md:flex">
      <Link href="/" className="flex items-center gap-3 rounded-xl px-2 py-1.5" aria-label="Viral Story Studio home">
        <span className="flex size-9 items-center justify-center rounded-xl bg-violet-500 text-white shadow-lg shadow-violet-950/40">
          <Clapperboard className="size-5" strokeWidth={2} />
        </span>
        <span>
          <span className="block text-sm font-semibold tracking-tight text-white">Viral Story</span>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-500">Studio</span>
        </span>
      </Link>

      <nav className="mt-9 space-y-1" aria-label="Primary navigation">
        {primaryLinks.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors", active ? "bg-white/[0.07] font-medium text-white" : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200")}>
              <Icon className={cn("size-[18px]", active && "text-violet-300")} strokeWidth={1.8} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-1 border-t border-white/[0.07] pt-4">
        <Link href="#" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200"><HelpCircle className="size-[18px]" />Help & resources</Link>
        <Link href="/settings" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200"><Settings className="size-[18px]" />Settings</Link>
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-400 to-fuchsia-500 text-xs font-bold text-white">RS</div>
          <div className="min-w-0"><p className="truncate text-xs font-medium text-zinc-200">Creator workspace</p><p className="text-[11px] text-zinc-600">Free plan</p></div>
        </div>
      </div>
    </aside>
  );
}
