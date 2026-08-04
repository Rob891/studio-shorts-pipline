import "server-only";
import { open, type FileHandle } from "node:fs/promises";

const READ_CHUNK_BYTES = 256 * 1024;

export function createCancellationSafeFileStream(path: string, start: number, end: number) {
  let handle: FileHandle | null = null;
  let position = start;
  let closed = false;

  async function closeHandle() {
    const current = handle;
    handle = null;
    if (current) await current.close().catch(() => undefined);
  }

  return new ReadableStream<Uint8Array>({
    async start() { handle = await open(path, "r"); },
    async pull(controller) {
      if (closed || !handle) return;
      const remaining = end - position + 1;
      if (remaining <= 0) { closed = true; controller.close(); await closeHandle(); return; }
      const buffer = Buffer.allocUnsafe(Math.min(READ_CHUNK_BYTES, remaining));
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, position);
      if (closed) return;
      if (bytesRead === 0) { closed = true; controller.close(); await closeHandle(); return; }
      position += bytesRead;
      controller.enqueue(buffer.subarray(0, bytesRead));
      if (position > end && !closed) { closed = true; controller.close(); await closeHandle(); }
    },
    async cancel() { if (closed) return; closed = true; await closeHandle(); },
  });
}
