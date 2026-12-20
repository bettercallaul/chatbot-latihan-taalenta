"use client";

import { useEffect, useState } from "react";
import { AppShell, Card } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { deleteMistake, deleteVocab, listMistakes, listVocab, setMistakeResolved } from "@/lib/db";
import { SKILL_LABEL, type Mistake, type Vocab } from "@/lib/types";

type Tab = "kesalahan" | "kosakata";

function Bank() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("kesalahan");
  const [mistakes, setMistakes] = useState<Mistake[] | null>(null);
  const [vocab, setVocab] = useState<Vocab[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    Promise.all([listMistakes(user.uid), listVocab(user.uid)])
      .then(([m, v]) => {
        setMistakes(m);
        setVocab(v);
      })
      .catch(() => setError("Gagal memuat bank. Cek koneksi internet."));
  }, [user]);

  async function toggle(m: Mistake) {
    if (!user) return;
    await setMistakeResolved(user.uid, m.id, !m.resolved);
    setMistakes((list) => list?.map((x) => (x.id === m.id ? { ...x, resolved: !x.resolved } : x)) ?? list);
  }

  async function removeMistake(id: string) {
    if (!user) return;
    await deleteMistake(user.uid, id);
    setMistakes((list) => list?.filter((x) => x.id !== id) ?? list);
  }

  async function removeVocab(id: string) {
    if (!user) return;
    await deleteVocab(user.uid, id);
    setVocab((list) => list?.filter((x) => x.id !== id) ?? list);
  }

  const open = mistakes?.filter((m) => !m.resolved).length ?? 0;

  return (
    <div className="space-y-4 px-4 py-4">
      <div role="tablist" aria-label="Isi bank" className="grid grid-cols-2 rounded-xl border border-line bg-card p-1">
        {(["kesalahan", "kosakata"] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-10 rounded-lg text-sm font-medium capitalize ${tab === t ? "bg-accent text-white" : "text-muted"}`}
          >
            {t === "kesalahan" ? `Kesalahan (${open})` : `Kosakata (${vocab?.length ?? 0})`}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {tab === "kesalahan" &&
        (mistakes === null ? (
          <p className="text-sm text-muted">Memuat…</p>
        ) : mistakes.length === 0 ? (
          <p className="text-sm text-muted">Belum ada kesalahan tercatat. Mulai latihan, nanti otomatis masuk sini.</p>
        ) : (
          <ul className="space-y-2">
            {mistakes.map((m) => (
              <li key={m.id}>
                <Card className={`space-y-2 ${m.resolved ? "opacity-60" : ""}`}>
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>{SKILL_LABEL[m.skill]}</span>
                    <span>{m.resolved ? "Sudah dikuasai" : "Perlu diulang"}</span>
                  </div>
                  <p>
                    <span className="text-red-700 line-through">{m.wrong}</span>
                    <span className="mx-1.5 text-muted">→</span>
                    <span className="font-semibold text-emerald-800">{m.correct}</span>
                  </p>
                  <p className="text-sm text-muted">{m.explanation}</p>
                  <div className="flex gap-3 text-sm">
                    <button onClick={() => toggle(m)} className="min-h-9 text-accent-strong underline">
                      {m.resolved ? "Tandai perlu diulang" : "Tandai sudah dikuasai"}
                    </button>
                    <button onClick={() => removeMistake(m.id)} className="min-h-9 text-red-700 underline">
                      Hapus
                    </button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        ))}

      {tab === "kosakata" &&
        (vocab === null ? (
          <p className="text-sm text-muted">Memuat…</p>
        ) : vocab.length === 0 ? (
          <p className="text-sm text-muted">Belum ada kosakata. Kata baru dari latihan akan tersimpan di sini.</p>
        ) : (
          <ul className="space-y-2">
            {vocab.map((v) => (
              <li key={v.id}>
                <Card className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-semibold">{v.word}</p>
                    <button onClick={() => removeVocab(v.id)} className="min-h-9 text-sm text-red-700 underline">
                      Hapus
                    </button>
                  </div>
                  <p className="text-sm">{v.meaning}</p>
                  <p className="text-sm italic text-muted">“{v.example}”</p>
                </Card>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}

export default function BankPage() {
  return (
    <AppShell title="Bank kesalahan & kosakata">
      <Bank />
    </AppShell>
  );
}
