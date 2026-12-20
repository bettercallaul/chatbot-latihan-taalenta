import { z } from "zod";
import { errorResponse, structured } from "@/lib/server/gemini";
import { ANALYZE_SYSTEM } from "@/lib/server/prompts";
import { AuthError, verifyRequest } from "@/lib/server/verify";
import { verdictFromLabel } from "@/lib/levels";
import type { AnalyzeResult } from "@/lib/types";

const skill = z.enum(["grammar", "vocabulary", "reading", "writing"]);

const Body = z.object({
  tutorMessage: z.string().max(8000),
  learnerAnswer: z.string().max(8000),
  tutorFeedback: z.string().max(8000),
  focus: z.union([skill, z.literal("bebas")]),
  reviewMistakes: z
    .array(z.object({ id: z.string(), skill, wrong: z.string(), correct: z.string() }))
    .max(5),
});

const Result = z.object({
  verdict: z.enum(["benar", "kurang", "salah", "bukan_jawaban"]),
  skill,
  mistakes: z.array(z.object({ wrong: z.string(), correct: z.string(), explanation: z.string() })),
  vocab: z.array(z.object({ word: z.string(), meaning: z.string(), example: z.string() })),
  resolvedMistakeIds: z.array(z.string()),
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
  const { tutorMessage, learnerAnswer, tutorFeedback, focus, reviewMistakes } = parsed.data;

  const review = reviewMistakes.length
    ? reviewMistakes.map((m) => `- id=${m.id} [${m.skill}] salah: "${m.wrong}" → benar: "${m.correct}"`).join("\n")
    : "(tidak ada)";

  try {
    const out = await structured(
      Result,
      ANALYZE_SYSTEM,
      `Fokus sesi: ${focus}\n\nKesalahan lama yang sedang diulang:\n${review}\n\n<pesan_tutor>\n${tutorMessage}\n</pesan_tutor>\n\n<jawaban_pengguna>\n${learnerAnswer}\n</jawaban_pengguna>\n\n<feedback_tutor>\n${tutorFeedback}\n</feedback_tutor>`,
      req.signal,
    );
    if (!out) {
      // Gagal menganalisis bukan masalah besar: anggap bukan jawaban, tidak ada yang disimpan.
      const fallback: AnalyzeResult = {
        verdict: "bukan_jawaban",
        skill: focus === "bebas" ? "grammar" : focus,
        mistakes: [],
        vocab: [],
        resolvedMistakeIds: [],
      };
      return Response.json(fallback);
    }

    // Hanya terima id kesalahan yang memang dikirim, dan batasi jumlah item
    const validIds = new Set(reviewMistakes.map((m) => m.id));
    // Verdict mengikuti label tutor (deterministik). Tanpa label = tutor tidak sedang menilai
    // (pengguna bertanya / minta petunjuk), jadi tidak memengaruhi level.
    const verdict = verdictFromLabel(tutorFeedback) ?? "bukan_jawaban";
    const result: AnalyzeResult = {
      ...out,
      verdict,
      // Jawaban yang dinilai benar tidak boleh menambah kesalahan baru
      ...(verdict === "benar" ? { mistakes: [] } : {}),
      mistakes: out.mistakes.slice(0, 3),
      vocab: out.vocab.slice(0, 2),
      resolvedMistakeIds: out.resolvedMistakeIds.filter((id) => validIds.has(id)),
    };
    return Response.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
