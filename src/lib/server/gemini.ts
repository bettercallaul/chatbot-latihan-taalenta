import { ApiError, GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";

/**
 * Urutan model per tugas: model pertama dipakai, sisanya cadangan saat server sibuk.
 * Diukur 19 Des 2026: flash-lite ~1–3 dtk; flash 9–24 dtk dan sering 503/429 (high demand),
 * jadi flash hanya jadi cadangan.
 */
export const CHAT_MODELS = ["gemini-3.5-flash-lite", "gemini-3.5-flash"];
export const STRUCTURED_MODELS = ["gemini-3.5-flash-lite", "gemini-3.5-flash"];

// Uji 6 penilaian jawaban mixed conditional: flash-lite MINIMAL 4/6 (salah menilai jawaban benar),
// LOW 6/6 (~1,5 dtk). Analisis: LOW sering salah, MEDIUM lebih baik (~1,4 dtk).
export const CHAT_THINKING = { thinkingLevel: ThinkingLevel.LOW };
export const STRUCTURED_THINKING = { thinkingLevel: ThinkingLevel.MEDIUM };

/** Status yang artinya "model ini sedang tidak bisa melayani, coba model lain". */
const OVERLOADED = new Set([429, 500, 503, 504]);

class MissingKey extends Error {}

let client: GoogleGenAI | null = null;

export function gemini() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new MissingKey();
  // Default SDK: 5 percobaan dengan jeda sampai 60 dtk → request bisa menggantung >1 menit.
  // Cukup 1 retry singkat, lalu pindah ke model cadangan.
  client ??= new GoogleGenAI({
    apiKey,
    httpOptions: { retryOptions: { attempts: 2, initialDelay: 0.5, maxDelay: 2 } },
  });
  return client;
}

/** Jalankan fn dengan model pertama; kalau server sibuk, coba model berikutnya. */
export async function withFallback<T>(
  models: string[],
  signal: AbortSignal,
  fn: (model: string) => Promise<T>,
): Promise<T> {
  let lastError: unknown;
  for (const model of models) {
    if (signal.aborted) break;
    try {
      return await fn(model);
    } catch (err) {
      lastError = err;
      if (!(err instanceof ApiError && OVERLOADED.has(err.status))) throw err;
      console.warn(`[gemini] ${model} sibuk (${err.status}), mencoba model cadangan`);
    }
  }
  throw lastError;
}

export async function structured<T extends z.ZodObject>(
  schema: T, systemInstruction: string, contents: string, signal: AbortSignal,
): Promise<z.output<T> | null> {
  const response = await withFallback(STRUCTURED_MODELS, signal, (model) =>
    gemini().models.generateContent({
      model,
      contents,
      config: {
        systemInstruction,
        abortSignal: signal,
        thinkingConfig: STRUCTURED_THINKING,
        responseMimeType: "application/json",
        responseJsonSchema: z.toJSONSchema(schema),
      },
    }),
  );
  const text = response.text;
  if (!text) return null;
  try {
    return schema.safeParse(JSON.parse(text)).data ?? null;
  } catch {
    return null;
  }
}

export function errorResponse(err: unknown) {
  if (err instanceof MissingKey || (err instanceof ApiError &&
      (err.status === 401 || err.status === 403 || err.message.includes("API_KEY_INVALID")))) {
    return Response.json({ error: "Periksa GEMINI_API_KEY dan izin akses model di server" }, { status: 500 });
  }
  if (err instanceof ApiError && (err.status === 503 || err.status === 504 || err.status === 500)) {
    return Response.json({ error: "Server Gemini sedang sibuk. Tunggu sebentar lalu kirim ulang." }, { status: 503 });
  }
  if (err instanceof ApiError && err.status === 429) {
    return Response.json({ error: "Terlalu banyak permintaan, coba lagi sebentar" }, { status: 429 });
  }
  console.error(err);
  return Response.json({ error: "Gagal mendapatkan respons Gemini" }, { status: 502 });
}
