"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Card, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { createProfile } from "@/lib/db";
import { PLACEMENT, scorePlacement } from "@/lib/placement";
import { GOALS, LEVEL_LABEL, SKILL_LABEL, SKILLS, type Goal, type Level, type Skill } from "@/lib/types";

type Step = "goal" | "test" | "result";

export default function OnboardingPage() {
  const { user, profile, loading, setProfile } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState<Step>("goal");
  const [nameInput, setName] = useState<string | null>(null);
  // Default: nama depan dari akun Google, sampai user mengetik sendiri
  const name = nameInput ?? user?.displayName?.split(" ")[0] ?? "";
  const [goal, setGoal] = useState<Goal | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [levels, setLevels] = useState<Record<Skill, Level> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/");
    else if (profile?.onboarded) router.replace("/belajar");
  },[loading, user, profile, router]);

  if (loading || !user || profile?.onboarded) return <Spinner />;

  const qIndex = answers.length;
  const q = PLACEMENT[qIndex];

  function nextQuestion() {
    if (selected === null) return;
    const next = [...answers, selected];
    setAnswers(next);
    setSelected(null);
    if (next.length === PLACEMENT.length) {
      setLevels(scorePlacement(next));
      setStep("result");
    }
  }

  async function finish() {
    if (!user || !goal || !levels) return;
    setSaving(true);
    setError(null);
    try {
      const p = await createProfile(user.uid, name.trim() || "Kamu", goal, levels);
      setProfile(p);
      router.replace("/belajar");
    } catch {
      setError("Gagal menyimpan profil. Cek koneksi dan aturan Firestore, lalu coba lagi.");
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-8">
      <div aria-hidden className="flex gap-1.5">
        {(["goal", "test", "result"] as Step[]).map((s, i) => (
          <span
            key={s}
            className={`h-1.5 flex-1 rounded-full ${
              ["goal", "test", "result"].indexOf(step) >= i ? "bg-accent" : "bg-line"
            }`}
          />
        ))}
      </div>

      {step === "goal" && (
        <>
          <div className="space-y-1">
            <h1 className="text-2xl font-bold">Kenalan dulu, yuk</h1>
            <p className="text-muted">Biar soalnya pas sama kebutuhanmu.</p>
          </div>

          <label className="space-y-1.5">
            <span className="text-sm font-semibold">Mau dipanggil apa?</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              className="min-h-11 w-full rounded-xl border border-line bg-card px-3"
            />
          </label>

          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-sm font-semibold">Tujuan utama belajarmu?</legend>
            {(Object.keys(GOALS) as Goal[]).map((g) => (
              <label
                key={g}
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 ${
                  goal === g ? "border-accent bg-sky-50" : "border-line bg-card"
                }`}
              >
                <input
                  type="radio"
                  name="goal"
                  checked={goal === g}
                  onChange={() => setGoal(g)}
                  className="accent-[var(--accent)]"
                />
                {GOALS[g]}
              </label>
            ))}
          </fieldset>

          <Button disabled={!goal || !name.trim()} onClick={() => setStep("test")}>
            Lanjut ke tes singkat (5 soal)
          </Button>
        </>
      )}

      {step === "test" && q && (
        <>
          <div className="space-y-1">
            <p className="text-sm text-muted">
              Soal {qIndex + 1} dari {PLACEMENT.length} · {SKILL_LABEL[q.skill]}
            </p>
            <h1 className="text-xl font-bold">Tes penempatan</h1>
            <p className="text-sm text-muted">Jawab sejujurnya, gak usah googling. Ini cuma buat nentuin level awal.</p>
          </div>

          <Card className="space-y-4">
            {q.passage && <p className="rounded-lg bg-background p-3 text-sm italic">{q.passage}</p>}
            <p className="font-semibold">{q.prompt}</p>
            <fieldset className="space-y-2">
              <legend className="sr-only">Pilihan jawaban</legend>
              {q.options.map((opt, i) => (
                <label
                  key={opt}
                  className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 ${
                    selected === i ? "border-accent bg-sky-50" : "border-line"
                  }`}
                >
                  <input
                    type="radio"
                    name={`q${qIndex}`}
                    checked={selected === i}
                    onChange={() => setSelected(i)}
                    className="accent-[var(--accent)]"
                  />
                  {opt}
                </label>
              ))}
            </fieldset>
          </Card>

          <Button disabled={selected === null} onClick={nextQuestion}>
            {qIndex + 1 === PLACEMENT.length ? "Lihat hasil" : "Soal berikutnya"}
          </Button>
        </>
      )}

      {step === "result" && levels && (
        <>
          <div className="space-y-1">
            <h1 className="text-2xl font-bold">Level awalmu</h1>
            <p className="text-muted">
              Benar {answers.filter((a, i) => a === PLACEMENT[i].answer).length} dari {PLACEMENT.length}. Level
              akan naik-turun otomatis seiring latihan.
            </p>
          </div>
          <Card>
            <ul className="divide-y divide-line">
              {SKILLS.map((s) => (
                <li key={s} className="flex items-center justify-between py-2.5">
                  <span>{SKILL_LABEL[s]}</span>
                  <span className="font-semibold">{LEVEL_LABEL[levels[s]]}</span>
                </li>
              ))}
            </ul>
          </Card>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <Button disabled={saving} onClick={finish}>
            {saving ? "Menyimpan…" : "Mulai belajar"}
          </Button>
        </>
      )}
    </main>
  );
}
