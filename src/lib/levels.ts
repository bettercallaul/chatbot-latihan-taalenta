import type { Level, Skill, SkillStat, Verdict } from "./types";

/** Naik level setelah 3 jawaban benar berturut-turut, turun setelah 2 salah berturut-turut. */
export const STREAK_UP = 3;
export const STREAK_DOWN = -2;

export function applyVerdict(
  level: Level,
  stat: SkillStat,
  verdict: Verdict,
): { level: Level; stat: SkillStat; changed: "naik" | "turun" | null } {
  if (verdict === "bukan_jawaban") return { level, stat, changed: null };

  const next: SkillStat = { ...stat };
  if (verdict === "benar") {
    next.correct += 1;
    next.streak = stat.streak > 0 ? stat.streak + 1 : 1;
  } else if (verdict === "salah") {
    next.wrong += 1;
    next.streak = stat.streak < 0 ? stat.streak - 1 : -1;
  } else {
    // "kurang": hampir benar, putus streak tanpa menghukum
    next.streak = 0;
  }

  if (next.streak >= STREAK_UP && level < 3) {
    return { level: (level + 1) as Level, stat: { ...next, streak: 0 }, changed: "naik" };
  }
  if (next.streak <= STREAK_DOWN && level > 1) {
    return { level: (level - 1) as Level, stat: { ...next, streak: 0 }, changed: "turun" };
  }
  return { level, stat: next, changed: null };
}

/**
 * Ambil verdict dari label yang ditulis tutor di awal balasannya.
 * Dengan begini badge, level, dan teks yang dibaca pengguna selalu konsisten.
 * Mengembalikan null kalau tidak ada label (misalnya pengguna sedang bertanya).
 */
export function verdictFromLabel(feedback: string): Verdict | null {
  const head = feedback.trimStart().slice(0, 40);
  if (head.startsWith("✅")) return "benar";
  if (head.startsWith("🟡")) return "kurang";
  if (head.startsWith("❌")) return "salah";
  return null;
}

export const emptyStats = (): Record<Skill, SkillStat> => ({
  grammar: { correct: 0, wrong: 0, streak: 0 },
  vocabulary: { correct: 0, wrong: 0, streak: 0 },
  reading: { correct: 0, wrong: 0, streak: 0 },
  writing: { correct: 0, wrong: 0, streak: 0 },
});
