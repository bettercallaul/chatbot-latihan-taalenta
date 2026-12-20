import type { Level, Skill } from "./types";

export type PlacementQuestion = {
  skill: Skill;
  prompt: string;
  passage?: string;
  options: string[];
  answer: number;
};

/** Tes penempatan 5 soal, urut dari mudah ke sulit. Tanpa panggilan AI, jadi gratis dan konsisten. */
export const PLACEMENT: PlacementQuestion[] = [
  {
    skill: "grammar",
    prompt: "She ___ to the office every day.",
    options: ["go", "goes", "going", "gone"],
    answer: 1,
  },
  {
    skill: "vocabulary",
    prompt: 'The meeting was postponed. Arti "postponed" adalah…',
    options: ["dibatalkan", "ditunda", "dipercepat", "dipindah ruangan"],
    answer: 1,
  },
  {
    skill: "grammar",
    prompt: "If I ___ more time, I would learn French.",
    options: ["have", "had", "will have", "having"],
    answer: 1,
  },
  {
    skill: "reading",
    passage:
      "Although the report was submitted on time, the manager asked for several revisions because some of the figures did not match the data in the appendix.",
    prompt: "Kenapa manajer meminta revisi?",
    options: [
      "Laporannya terlambat dikumpulkan",
      "Beberapa angka tidak cocok dengan data di lampiran",
      "Lampirannya hilang",
      "Manajer belum membaca laporannya",
    ],
    answer: 1,
  },
  {
    skill: "writing",
    prompt: "Kalimat pembuka email formal yang paling tepat untuk menindaklanjuti rapat adalah…",
    options: [
      "Hey, so about that meeting…",
      "I am write to follow up the meeting.",
      "I'm writing to follow up on our meeting last Tuesday.",
      "Following up meeting Tuesday, please reply.",
    ],
    answer: 2,
  },
];

export function scorePlacement(answers: number[]): Record<Skill, Level> {
  const score = answers.filter((a, i) => a === PLACEMENT[i].answer).length;
  const base: Level = score <= 1 ? 1 : score <= 3 ? 2 : 3;

  const levels = {} as Record<Skill, Level>;
  for (const skill of ["grammar", "vocabulary", "reading", "writing"] as Skill[]) {
    const idx = PLACEMENT.map((q, i) => (q.skill === skill ? i : -1)).filter((i) => i >= 0);
    const missed = idx.some((i) => answers[i] !== PLACEMENT[i].answer);
    levels[skill] = missed ? (Math.max(1, base - 1) as Level) : base;
  }
  return levels;
}
