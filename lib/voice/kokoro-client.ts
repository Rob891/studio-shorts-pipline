import { randomUUID } from "node:crypto";

import { generatedNarrationSchema, kokoroHealthSchema, kokoroVoicesResponseSchema, voiceGenerationUpstreamSchema } from "@/lib/schemas/generated-narration";
import { VoiceServiceError } from "@/lib/voice/voice-errors";
import type { GenerateNarrationInput, VoiceProvider } from "@/lib/voice/voice-provider";

const serviceUrl = () => (process.env.KOKORO_SERVICE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

async function upstream(path: string, init: RequestInit = {}, timeoutMs = 10_000): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${serviceUrl()}${path}`, { ...init, signal: controller.signal, cache: "no-store" });
  } catch {
    if (controller.signal.aborted) throw new VoiceServiceError("The local voice service took too long to respond.", "TIMEOUT");
    throw new VoiceServiceError("The local voice service is unavailable. Start the Kokoro server and try again.", "UNAVAILABLE");
  } finally { clearTimeout(timeout); }
}

async function json(response: Response): Promise<unknown> {
  return response.json().catch(() => null);
}

export class KokoroClient implements VoiceProvider {
  async health() {
    const response = await upstream("/health");
    if (!response.ok) throw new VoiceServiceError("Kokoro is not ready.", "UNAVAILABLE");
    return kokoroHealthSchema.parse(await json(response));
  }

  async voices() {
    const response = await upstream("/voices");
    if (!response.ok) throw new VoiceServiceError("Kokoro voices are unavailable.", "UNAVAILABLE");
    const parsed = kokoroVoicesResponseSchema.safeParse(await json(response));
    if (!parsed.success) throw new VoiceServiceError("The voice service returned an invalid voice list.", "INVALID_RESPONSE");
    return parsed.data.voices;
  }

  async generate(input: GenerateNarrationInput) {
    const voices = await this.voices();
    const selectedVoice = voices.find((voice) => voice.id === input.voiceId);
    if (!selectedVoice) throw new VoiceServiceError("The selected voice is not supported.", "INVALID_REQUEST");
    const response = await upstream("/generate-voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: input.text, voice: input.voiceId, speed: input.speed, projectId: input.projectId }) }, 120_000);
    if (!response.ok) throw new VoiceServiceError("Kokoro could not generate the narration. Please try again.", response.status === 422 ? "INVALID_REQUEST" : "GENERATION_FAILED");
    const parsed = voiceGenerationUpstreamSchema.safeParse(await json(response));
    if (!parsed.success) throw new VoiceServiceError("Kokoro returned invalid narration metadata.", "INVALID_RESPONSE");
    return generatedNarrationSchema.parse({
      id: randomUUID(), projectId: parsed.data.projectId, filename: parsed.data.filename,
      audioUrl: `/api/voice/audio/${parsed.data.projectId}/${parsed.data.filename}`,
      voiceId: parsed.data.voice, voiceName: selectedVoice.name, speed: parsed.data.speed,
      durationSeconds: parsed.data.durationSeconds, sampleRate: parsed.data.sampleRate,
      scriptId: input.scriptId, scriptWordCount: input.scriptWordCount, scriptSnapshot: input.text,
      generatedAt: parsed.data.generatedAt, provider: "kokoro",
    });
  }

  async audio(projectId: string, filename: string, range?: string) {
    const headers = range ? { Range: range } : undefined;
    const response = await upstream(`/audio/${projectId}/${filename}`, { headers }, 30_000);
    if (response.status === 404) throw new VoiceServiceError("The narration audio file was not found.", "NOT_FOUND");
    if (!response.ok || !response.headers.get("content-type")?.includes("audio/wav")) throw new VoiceServiceError("The narration audio could not be loaded.", "INVALID_RESPONSE");
    return response;
  }

  async delete(projectId: string, filename: string) {
    const response = await upstream(`/audio/${projectId}/${filename}`, { method: "DELETE" });
    if (!response.ok) throw new VoiceServiceError("The narration could not be removed.", "DELETE_FAILED");
    const body = await json(response);
    if (!body || typeof body !== "object" || !("deleted" in body) || !("missing" in body)) throw new VoiceServiceError("The voice service returned an invalid delete response.", "INVALID_RESPONSE");
    return { deleted: Boolean(body.deleted), missing: Boolean(body.missing) };
  }
}

export const kokoroClient = new KokoroClient();
