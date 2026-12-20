export const SKILLS = ["grammar", "vocabulary", "reading", "writing"] as const;
export type Skill = (typeof SKILLS)[number];

export const SKILL_LABEL: Record<Skill, string> = {
  grammar: "Grammar",
  vocabulary: "Vocabulary",
  reading: "Reading",
  writing: "Writing",
};

/** 1 = dasar, 2 = menengah, 3 = lanjut */
export type Level = 1 | 2 | 3;
export const LEVEL_LABEL: Record<Level, string> = {
  1: "Dasar",
  2: "Menengah",
  3: "Lanjut",
};

export const GOALS = {
  kerja: "Percakapan & komunikasi kerja",
  ujian: "Persiapan IELTS / TOEFL",
  email: "Menulis email & dokumen",
  umum: "Bahasa Inggris umum",
} as const;
export type Goal = keyof typeof GOALS;

export type SkillStat = { correct: number; wrong: number; streak: number };

export type Profile = {
  xp?: number;
  displayName: string;
  goal: Goal;
  levels: Record<Skill, Level>;
  stats: Record<Skill, SkillStat>;
  onboarded: boolean;
  createdAt: number;
};

/** "bebas" = chatbot memilih sendiri skill yang paling perlu dilatih */
export type Focus = Skill | "bebas";

export type Session = {
  id: string;
  title: string;
  summary: string;
  focus: Focus;
  materialId: string | null;
  createdAt: number;
  updatedAt: number;
};

export type ChatMessage = {
  id?: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  earnedXP?: number;
  verdict?: Verdict;
};

export type Verdict = "benar" | "kurang" | "salah" | "bukan_jawaban";

export type Mistake = {
  id: string;
  skill: Skill;
  wrong: string;
  correct: string;
  explanation: string;
  createdAt: number;
  resolved: boolean;
};

export type Vocab = {
  id: string;
  word: string;
  meaning: string;
  example: string;
  createdAt: number;
};

export type Material = {
  id: string;
  title: string;
  content: string;
  createdAt: number;
};

/** Body for POST /api/chat */
export type ChatRequest = {
  history: { role: "user" | "assistant"; content: string }[];
  profile: Pick<Profile, "displayName" | "goal" | "levels">;
  focus: Focus;
  material: { title: string; content: string } | null;
  reviewMistakes: Pick<Mistake, "id" | "skill" | "wrong" | "correct">[];
};

/** Body for POST /api/analyze */
export type AnalyzeRequest = {
  tutorMessage: string;
  learnerAnswer: string;
  /** Balasan tutor atas jawaban ini (berisi label ✅/🟡/❌). Sumber kebenaran untuk verdict. */
  tutorFeedback: string;
  focus: Focus;
  reviewMistakes: Pick<Mistake, "id" | "skill" | "wrong" | "correct">[];
};

export type AnalyzeResult = {
  verdict: Verdict;
  skill: Skill;
  mistakes: { wrong: string; correct: string; explanation: string }[];
  vocab: { word: string; meaning: string; example: string }[];
  resolvedMistakeIds: string[];
};

export type SummarizeResult = { title: string; summary: string };
