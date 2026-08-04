import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { youtubeChannelSchema } from "@/lib/schemas/youtube";
import { decryptToken, encryptToken } from "@/lib/youtube/youtube-token-encryption";

const ROOT = resolve(process.cwd(), "storage", "youtube");
const CONNECTION = resolve(ROOT, "connection.json");
const STATE = resolve(ROOT, "oauth-state.json");
const storedConnectionSchema = z.object({ encryptedRefreshToken: z.string().min(1), channel: youtubeChannelSchema, connectedAt: z.string().datetime() });
const stateSchema = z.object({ hash: z.string().length(64), expiresAt: z.string().datetime() });
async function atomic(path: string, data: unknown) { await mkdir(ROOT, { recursive: true }); const temp = `${path}.${randomUUID()}.tmp`; await writeFile(temp, JSON.stringify(data), { flag: "wx", mode: 0o600 }); await rename(temp, path); }

export async function saveConnection(refreshToken: string, channel: z.infer<typeof youtubeChannelSchema>) { await atomic(CONNECTION, { encryptedRefreshToken: encryptToken(refreshToken), channel, connectedAt: new Date().toISOString() }); }
export async function readConnection() { try { const value = storedConnectionSchema.parse(JSON.parse(await readFile(CONNECTION, "utf8"))); return { channel: value.channel, connectedAt: value.connectedAt, refreshToken: decryptToken(value.encryptedRefreshToken) }; } catch (error) { if (error instanceof Error && "code" in error && error.code === "ENOENT") return null; throw error; } }
export async function deleteConnection() { await unlink(CONNECTION).catch((error) => { if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error; }); }
export function hashState(state: string) { return createHash("sha256").update(state).digest("hex"); }
export async function saveOAuthState(state: string) { await atomic(STATE, { hash: hashState(state), expiresAt: new Date(Date.now() + 10 * 60_000).toISOString() }); }
export async function consumeOAuthState(state: string) { try { const stored = stateSchema.parse(JSON.parse(await readFile(STATE, "utf8"))); await unlink(STATE).catch(() => undefined); return Date.parse(stored.expiresAt) > Date.now() && stored.hash === hashState(state); } catch { await unlink(STATE).catch(() => undefined); return false; } }
