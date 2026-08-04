import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { YouTubeError } from "@/lib/youtube/youtube-errors";

function encryptionKey(value = process.env.YOUTUBE_TOKEN_ENCRYPTION_KEY) {
  if (!value) throw new YouTubeError("YouTube token encryption is not configured.", "YOUTUBE_NOT_CONFIGURED", 503);
  const key = /^[a-fA-F0-9]{64}$/.test(value) ? Buffer.from(value, "hex") : Buffer.from(value, "base64");
  if (key.length !== 32) throw new YouTubeError("YOUTUBE_TOKEN_ENCRYPTION_KEY must decode to exactly 32 bytes.", "YOUTUBE_NOT_CONFIGURED", 503);
  return key;
}

export function encryptToken(token: string, keyValue?: string) {
  const iv = randomBytes(12); const cipher = createCipheriv("aes-256-gcm", encryptionKey(keyValue), iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${ciphertext.toString("base64url")}`;
}

export function decryptToken(payload: string, keyValue?: string) {
  try { const [iv, tag, ciphertext] = payload.split("."); if (!iv || !tag || !ciphertext) throw new Error(); const decipher = createDecipheriv("aes-256-gcm", encryptionKey(keyValue), Buffer.from(iv, "base64url")); decipher.setAuthTag(Buffer.from(tag, "base64url")); return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8"); }
  catch (error) { if (error instanceof YouTubeError) throw error; throw new YouTubeError("The stored YouTube connection could not be decrypted. Reconnect YouTube.", "TOKEN_DECRYPT_FAILED", 401); }
}
