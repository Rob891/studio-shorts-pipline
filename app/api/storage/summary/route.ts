import { scanAllStorage } from "@/lib/storage/storage-manager";
export const runtime = "nodejs"; export async function GET() { try { return Response.json(await scanAllStorage()); } catch { return Response.json({ error: { code: "STORAGE_SCAN", message: "Local storage usage could not be scanned." } }, { status: 500 }); } }
