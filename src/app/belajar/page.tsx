"use client";

import { AccountProgress } from "@/components/account-progress";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell, Button, Card } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { createSession, listMaterials, listMistakes, listSessions } from "@/lib/db";
import {
  LEVEL_LABEL,
  SKILL_LABEL,
  SKILLS,
  type Focus,
  type Material,
  type Session,
} from "@/lib/types";

function Dashboard() {
  const { user, profile } = useAuth();
  const [bonus, setBonus] = useState(0);
  useEffect(() => {
    if (!user) return;
    const key = "sessionBonus:" + user.uid;
    const value = Number(sessionStorage.getItem(key));
    if (!value) return;
    const timer = setTimeout(() => {
      sessionStorage.removeItem(key);
      setBonus(value);
    }, 0);
    return () => clearTimeout(timer);
  }, [user]);
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [openMistakes, setOpenMistakes] = useState(0);
  const [focus, setFocus] = useState<Focus>("bebas");
  const [materialId, setMaterialId] = useState<string>("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    Promise.all([listSessions(user.uid, 10), listMaterials(user.uid), listMistakes(user.uid, true)])
      .then(([s, m, k]) => {
        setSessions(s);
        setMaterials(m);
        setOpenMistakes(k.length);
      })
      .catch(() => setError("Gagal memuat data. Cek koneksi internet."));
  }, [user]);

  async function start() {
    if (!user) return;
    setStarting(true);
    setError(null);
    try {
      const id = await createSession(user.uid, focus, materialId || null);
      router.push(`/sesi/${id}`);
    } catch {
      setError("Gagal membuat sesi baru.");
    } finally {
      // Next.js menyimpan state halaman yang ditinggalkan; reset supaya tombol tidak
      // tetap "Menyiapkan…" saat user kembali ke /belajar.
      setStarting(false);
    }
  }

  if (!profile) return null;

  return (
    <div className="space-y-5 px-4 py-5">
      <div>
        <h1 className="text-2xl font-bold">Halo, {profile.displayName} 👋</h1>
        <p className="text-muted">
          {openMistakes > 0
            ? `Ada ${openMistakes} kesalahan yang nunggu diulang. Tutor bakal nyelipin di awal sesi.`
            : "Siap latihan 10–15 menit hari ini?"}
        </p>
      </div>

      <AccountProgress xp={profile.xp} earned={bonus} />

      <Card className="space-y-4">
        <h2 className="font-semibold">Mulai sesi baru</h2>

        <fieldset>
          <legend className="mb-2 text-sm text-muted">Fokus latihan</legend>
          <div className="flex flex-wrap gap-2">
            {(["bebas", ...SKILLS] as Focus[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFocus(f)}
                aria-pressed={focus === f}
                className={`min-h-10 rounded-full border px-3.5 text-sm ${
                  focus === f ? "border-accent bg-accent text-white" : "border-line bg-card"
                }`}
              >
                {f === "bebas" ? "Bebas" : SKILL_LABEL[f]}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="block space-y-1.5">
          <span className="text-sm text-muted">Pakai materi sendiri (opsional)</span>
          <select
            value={materialId}
            onChange={(e) => setMaterialId(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-line bg-card px-3"
          >
            <option value="">Tanpa materi, biar tutor yang pilih</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
          {materials.length === 0 && (
            <span className="block text-xs text-muted">
              Belum ada materi.{" "}
              <Link href="/materiku" className="text-accent-strong underline">
                Tambah di Materiku
              </Link>
            </span>
          )}
        </label>

        <Button onClick={start} disabled={starting} className="w-full">
          {starting ? "Menyiapkan…" : "Mulai belajar"}
        </Button>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </Card>

      <section className="space-y-2">
        <h2 className="font-semibold">Level kemampuan</h2>
        <div className="grid grid-cols-2 gap-2">
          {SKILLS.map((s) => {
            const lv = profile.levels[s];
            return (
              <Card key={s} className="space-y-2 p-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium">{SKILL_LABEL[s]}</span>
                  <span className="text-xs text-muted">{LEVEL_LABEL[lv]}</span>
                </div>
                <div className="flex gap-1" aria-label={`Level ${lv} dari 3`}>
                  {[1, 2, 3].map((n) => (
                    <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= lv ? "bg-accent" : "bg-line"}`} />
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Riwayat sesi</h2>
        {sessions === null ? (
          <p className="text-sm text-muted">Memuat…</p>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-muted">Belum ada sesi. Mulai yang pertama di atas.</p>
        ) : (
          <ul className="space-y-2">
            {sessions.map((s) => (
              <li key={s.id}>
                <Link href={`/sesi/${s.id}`} className="block rounded-2xl border border-line bg-card p-3 hover:border-accent">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">{s.title}</span>
                    <span className="shrink-0 text-xs text-muted">
                      {new Date(s.updatedAt).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}
                    </span>
                  </div>
                  {s.summary && <p className="mt-1 line-clamp-2 text-sm text-muted">{s.summary}</p>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function BelajarPage() {
  return (
    <AppShell>
      <Dashboard />
    </AppShell>
  );
}
