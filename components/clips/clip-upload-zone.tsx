"use client";

import { Film, LoaderCircle, Upload } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";

export function ClipUploadZone({ disabled, uploading, onFiles }: { disabled: boolean; uploading: boolean; onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null); const [dragging, setDragging] = useState(false);
  function accept(files: FileList | null) { if (!files?.length) return; onFiles(Array.from(files)); if (input.current) input.current.value = ""; }
  return <div onDragEnter={(event) => { event.preventDefault(); setDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); if (!disabled) accept(event.dataTransfer.files); }} className={`rounded-2xl border border-dashed p-7 text-center transition-colors ${dragging ? "border-violet-300 bg-violet-500/10" : "border-white/10 bg-white/[0.02]"}`} aria-busy={uploading}>
    <input ref={input} id="clip-files" className="sr-only" type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" multiple disabled={disabled} onChange={(event) => accept(event.target.files)} />
    <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-300">{uploading ? <LoaderCircle className="size-5 animate-spin" /> : <Film className="size-5" />}</span>
    <h3 className="mt-4 text-base font-semibold text-white">{uploading ? "Uploading clips locally…" : "Drop video clips here"}</h3>
    <p className="mt-2 text-sm text-zinc-500">MP4, MOV, or WebM · up to 250 MB each · 20 files per batch</p>
    <Button type="button" variant="outline" className="mt-5" disabled={disabled} onClick={() => input.current?.click()} aria-label="Browse video files"><Upload className="size-4" />Browse files</Button>
  </div>;
}
