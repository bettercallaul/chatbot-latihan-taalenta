import type { Verdict } from "./types";

const ranks = ["Beginner", "Explorer", "Learner", "Challenger", "Achiever", "Expert", "Master"];
const thresholds = [0, 100, 250, 500, 1000, 2000, 3500];

export function accountProgress(xp = 0) {
  const index = thresholds.findLastIndex((min) => xp >= min);
  const start = thresholds[index];
  const target = thresholds[index + 1];
  return {
    level: index + 1,
    rank: ranks[index],
    remaining: target ? target - xp : 0,
    percent: target ? ((xp - start) / (target - start)) * 100 : 100,
  };
}

export function answerXP(verdict: Verdict, repaired: number) {
  if (verdict === "bukan_jawaban") return 0;
  const base = verdict === "benar" ? 10 : verdict === "kurang" ? 5 : 0;
  return base + 5 * repaired;
}

export function sessionXP(session: { hasAnswer?: boolean; bonusPaid?: boolean }) {
  return session.hasAnswer && !session.bonusPaid ? 20 : 0;
}
