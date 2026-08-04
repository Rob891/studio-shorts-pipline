export function PersonGridSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3" aria-label="Generating five people" aria-busy="true">
      {Array.from({ length: 5 }, (_, index) => <div key={index} className="h-[430px] animate-pulse rounded-2xl border border-white/[0.07] bg-[#0d0e13] p-5"><div className="flex gap-3"><div className="size-12 rounded-2xl bg-white/[0.06]" /><div className="space-y-2 pt-1"><div className="h-4 w-28 rounded bg-white/[0.06]" /><div className="h-3 w-16 rounded bg-white/[0.04]" /></div></div><div className="mt-8 space-y-3">{Array.from({ length: 6 }, (_, row) => <div key={row} className="h-3 rounded bg-white/[0.04]" style={{ width: `${92 - (row % 3) * 12}%` }} />)}</div><div className="mt-8 h-20 rounded-xl bg-white/[0.035]" /><div className="mt-8 h-10 rounded-lg bg-white/[0.05]" /></div>)}
    </div>
  );
}
