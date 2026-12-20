import { z } from "zod";
import { CHAT_MODELS, CHAT_THINKING, errorResponse, gemini, withFallback } from "@/lib/server/gemini";
import { contextBlock, TUTOR_SYSTEM } from "@/lib/server/prompts";
import { AuthError, verifyRequest } from "@/lib/server/verify";
import type { ChatRequest } from "@/lib/types";

const skill = z.enum(["grammar", "vocabulary", "reading", "writing"]);
const level = z.union([z.literal(1), z.literal(2), z.literal(3)]);

const Body = z.object({
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) }))
    .max(200),
  profile: z.object({
    displayName: z.string().max(100),
    goal: z.enum(["kerja", "ujian", "email", "umum"]),
    levels: z.object({ grammar: level, vocabulary: level, reading: level, writing: level }),
  }),
  focus: z.union([skill, z.literal("bebas")]),
  material: z.object({ title: z.string().max(200), content: z.string().max(20000) }).nullable(),
  reviewMistakes: z
    .array(z.object({ id: z.string(), skill, wrong: z.string(), correct: z.string() }))
    .max(5),
});

export async function POST(req: Request) {
  try {
    await verifyRequest(req);
  } catch (e) {
    if (e instanceof AuthError) return Response.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Format request tidak valid" }, { status: 400 });
  const body: ChatRequest = parsed.data;

  // Percakapan selalu diawali pesan user sintetis "Mulai sesi" (tidak disimpan di Firestore),
  // supaya sapaan pembuka tutor bisa jadi pesan assistant pertama.
  const contents = [
    { role: "user", parts: [{ text: "Mulai sesi" }] },
    ...body.history.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
  ];

  try {
    const abort = new AbortController();
    const signal = AbortSignal.any([req.signal, abort.signal]);
    // Fallback hanya berlaku sebelum stream dimulai (error 503 muncul saat membuka koneksi).
    const stream = await withFallback(CHAT_MODELS, signal, (model) =>
      gemini().models.generateContentStream({
        model,
        contents,
        config: {
          systemInstruction: TUTOR_SYSTEM + "\n\n" + contextBlock(body),
          abortSignal: signal,
          thinkingConfig: CHAT_THINKING,
        },
      }),
    );

    const encoder = new TextEncoder();
    const readable = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          let hasText = false;
          for await (const chunk of stream) {
            if (signal.aborted) return;
            const text = chunk.text;
            if (!text) continue;
            hasText = true;
            controller.enqueue(encoder.encode(text));
          }
          if (!hasText) {
            controller.enqueue(
              encoder.encode("\n\nMaaf, aku tidak bisa melanjutkan bagian ini. Yuk coba soal lain."),
            );
          }
          controller.close();
        } catch {
          if (signal.aborted) return;
          controller.enqueue(encoder.encode("\n\n⚠️ Koneksi ke tutor terputus. Coba kirim ulang."));
          controller.close();
        }
      },
      cancel() {
        abort.abort();
      },
    });

    return new Response(readable, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
