"use client";

import { AccountProgress } from "@/components/account-progress";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { AppShell, Button, RichText, Spinner } from "@/components/ui";
import { analyzeAnswer, streamChat, summarizeSession } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  addMessage,
  getMaterial,
  getSession,
  listMessages,
  listMistakes,
  saveAnalysis,
  finishSession,
} from "@/lib/db";
import {
  SKILL_LABEL,
  type ChatMessage,
  type Material,
  type Mistake,
  type Session,
  type Verdict,
} from "@/lib/types";

const VERDICT_BADGE: Record<Exclude<Verdict, "bukan_jawaban">, { label: string; cls: string }> = {
  benar: { label: "✅ Benar", cls: "bg-emerald-50 text-emerald-800" },
  kurang: { label: "🟡 Hampir", cls: "bg-amber-50 text-amber-800" },
  salah: { label: "❌ Belum tepat", cls: "bg-red-50 text-red-800" },
};

function ChatRoom({ sid }: { sid: string }) {
  const { user, profile, setProfile } = useAuth();
  const router = useRouter();

  const [session, setSession] = useState<Session | null>(null);
  const [material, setMaterial] = useState<Material | null>(null);
  const [review, setReview] = useState<Mistake[]>([]);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [earned, setEarned] = useState(0);
  const [assessing, setAssessing] = useState(false);
  const [sending, setSending] = useState(false);
  const [ending, setEnding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);
  const profileRef = useRef(profile);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  // Muat sesi, pesan, materi, dan kesalahan untuk diulang
  useEffect(() => {
    if (!user) return;
    (async () => {
      const s = await getSession(user.uid, sid);
      if (!s) {
        setError("Sesi tidak ditemukan.");
        return;
      }
      const [msgs, mat, open] = await Promise.all([
        listMessages(user.uid, sid),
        s.materialId ? getMaterial(user.uid, s.materialId) : Promise.resolve(null),
        listMistakes(user.uid, true),
      ]);
      setSession(s);
      setMaterial(mat);
      // Ulang maksimal 3 kesalahan, prioritaskan yang sesuai fokus sesi
      const sorted = [...open].sort(
        (a, b) => Number(b.skill === s.focus) - Number(a.skill === s.focus),
      );
      setReview(sorted.slice(0, 3));
      setMessages(msgs);
    })().catch(() => setError("Gagal memuat sesi. Cek koneksi internet."));
  }, [user, sid]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  /** Minta balasan tutor untuk riwayat yang diberikan, lalu simpan. */
  const runTutor = useCallback(
    async (history: ChatMessage[]) => {
      if (!user || !profileRef.current || !session) return null;
      const p = profileRef.current;
      setStreaming(true);
      setError(null);

      const placeholder: ChatMessage = { role: "assistant", content: "", createdAt: Date.now() };
      setMessages([...history, placeholder]);

      try {
        const full = await streamChat(
          {
            history: history.map((m) => ({ role: m.role, content: m.content })),
            profile: { displayName: p.displayName, goal: p.goal, levels: p.levels },
            focus: session.focus,
            material: material ? { title: material.title, content: material.content } : null,
            reviewMistakes: review.map(({ id, skill, wrong, correct }) => ({ id, skill, wrong, correct })),
          },
          (delta) =>
            setMessages((prev) => {
              if (!prev) return prev;
              const copy = [...prev];
              const last = copy[copy.length - 1];
              copy[copy.length - 1] = { ...last, content: last.content + delta };
              return copy;
            }),
        );
        const saved: ChatMessage = { ...placeholder, content: full.trim(), createdAt: Date.now() };
        saved.id = await addMessage(user.uid, sid, saved);
        setMessages([...history, saved]);
        return saved;
      } catch (e) {
        setMessages(history);
        setError(e instanceof Error ? e.message : "Tutor gagal membalas.");
        return null;
      } finally {
        setStreaming(false);
      }
    },
    [user, session, material, review, sid],
  );

  // Sesi baru: tutor membuka percakapan
  useEffect(() => {
    if (messages && messages.length === 0 && session && !startedRef.current) {
      startedRef.current = true;
      void runTutor([]);
    }
  }, [messages, session, runTutor]);

  /** Analisis jawaban di latar belakang: simpan kesalahan, kosakata, dan sesuaikan level. */
  async function analyze(tutorMessage: string, answer: ChatMessage, tutorFeedback: string) {
    if (!user || !session || !profileRef.current) return;
    if (!answer.id) return;
    setAssessing(true);
    try {
      const result = await analyzeAnswer({
        tutorMessage,
        learnerAnswer: answer.content,
        tutorFeedback,
        focus: session.focus,
        reviewMistakes: review.map(({ id, skill, wrong, correct }) => ({ id, skill, wrong, correct })),
      });
      const saved = await saveAnalysis(user.uid, sid, answer.id, {
        ...result,
        resolvedMistakeIds: result.resolvedMistakeIds.filter((id) => review.some((m) => m.id === id)),
      });
      if (!saved) return;
      const { profile: next, changed, earned } = saved;
      setEarned(earned);
      setProfile(next);

      if (result.verdict !== "bukan_jawaban" && answer.id) {
        setMessages((prev) =>
          prev?.map((m) => (m.id === answer.id ? { ...m, verdict: result.verdict, earnedXP: earned } : m)) ?? prev,
        );
      }
      if (result.resolvedMistakeIds.length) {
        setReview((r) => r.filter((m) => !result.resolvedMistakeIds.includes(m.id)));
      }

      const notes: string[] = [];
      if (changed) {
        notes.push(
          changed === "naik"
            ? `🎉 Level ${SKILL_LABEL[result.skill]} naik!`
            : `Level ${SKILL_LABEL[result.skill]} diturunkan sedikit biar lebih pas.`,
        );
      }
      if (result.mistakes.length) notes.push(`📒 ${result.mistakes.length} kesalahan dicatat ke Bank`);
      if (result.vocab.length) notes.push(`📝 ${result.vocab.length} kosakata baru disimpan`);
      if (notes.length) setNotice(notes.join(" · "));
    } catch {
      setNotice("Jawaban belum bisa dinilai. XP belum tercatat.");
    } finally {
      setAssessing(false);
    }
  }

  async function send() {
    const text = draft.trim();
    if (!text || !user || !messages || streaming || sending || ending || assessing) return;
    setSending(true);
    setEarned(0);
    setDraft("");
    setNotice(null);

    const userMsg: ChatMessage = { role: "user", content: text, createdAt: Date.now() };
    try {
      userMsg.id = await addMessage(user.uid, sid, userMsg);
    } catch {
      setError("Gagal menyimpan pesan. Cek koneksi internet.");
      setSending(false);
      setDraft(text);
      return;
    }
    setSending(false);
    await respond([...messages, userMsg]);
  }

  /**
   * Minta tutor membalas jawaban terakhir user, lalu analisis jawaban itu dengan
   * feedback tutor sebagai acuan (supaya badge & level sama dengan yang tutor katakan).
   */
  async function respond(history: ChatMessage[]) {
    const answer = history.at(-1);
    const question = history.findLast((m) => m.role === "assistant");
    setMessages(history);
    const reply = await runTutor(history);
    if (reply && answer?.role === "user" && question) {
      void analyze(question.content, answer, reply.content);
    }
  }

  async function endSession() {
    if (!user || !messages) return;
    setEnding(true);
    const summary = messages.some((m) => m.role === "user")
      ? await summarizeSession(messages).catch(() => ({}))
      : {};
    try {
      const saved = await finishSession(user.uid, sid, summary);
      setProfile(saved.profile);
      if (saved.earned) sessionStorage.setItem("sessionBonus:" + user.uid, String(saved.earned));
      router.push("/belajar");
    } catch {
      setEnding(false);
      setError("Gagal menyelesaikan sesi. Coba lagi.");
    }
  }

  if (error && !messages) {
    return (
      <div className="space-y-3 p-6">
        <p role="alert" className="text-red-700">
          {error}
        </p>
        <Link href="/belajar" className="text-accent-strong underline">
          Kembali
        </Link>
      </div>
    );
  }
  if (!messages || !session) return <Spinner label="Menyiapkan sesi…" />;

  const focusLabel = session.focus === "bebas" ? "Bebas" : SKILL_LABEL[session.focus];

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center gap-3 border-b border-line bg-card px-3 py-2.5">
        <Link href="/belajar" aria-label="Kembali ke beranda" className="grid h-10 w-10 place-items-center rounded-full hover:bg-background">
          ←
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{session.title === "Sesi baru" ? "Sesi latihan" : session.title}</p>
          <p className="truncate text-xs text-muted">
            Fokus: {focusLabel}
            {material ? ` · Materi: ${material.title}` : ""}
          </p>
        </div>
        <Button variant="ghost" onClick={endSession} disabled={ending || streaming || assessing || sending} className="px-3">
          {ending ? "Merangkum…" : "Selesai"}
        </Button>
      </header>
      <AccountProgress compact xp={profile?.xp} earned={earned} />

      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-4" aria-live="polite">
        {messages.map((m, i) => (
          <div key={m.id ?? `tmp-${i}`} className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed ${
                m.role === "user" ? "rounded-br-md bg-accent text-white" : "rounded-bl-md border border-line bg-card"
              }`}
            >
              {m.content ? (
                <RichText text={m.content} />
              ) : (
                <span className="inline-flex gap-1" aria-label="Tutor sedang mengetik">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-muted" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-muted [animation-delay:120ms]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-muted [animation-delay:240ms]" />
                </span>
              )}
            </div>
            {m.role === "user" && m.verdict && m.verdict !== "bukan_jawaban" && (
              <span className={`mt-1 rounded-full px-2 py-0.5 text-xs ${VERDICT_BADGE[m.verdict].cls}`}>
                {VERDICT_BADGE[m.verdict].label}{m.earnedXP ? ` · +${m.earnedXP} XP` : ""}
              </span>
            )}
          </div>
        ))}
        {!streaming && messages.at(-1)?.role === "user" && (
          // Balasan tutor gagal / terputus: pesan user sudah tersimpan, tinggal minta ulang.
          <div className="flex justify-start">
            <Button variant="ghost" onClick={() => void respond(messages)}>
              ↻ Minta balasan lagi
            </Button>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {(notice || error) && (
        <div
          role={error ? "alert" : "status"}
          className={`mx-3 mb-2 rounded-xl px-3 py-2 text-sm ${error ? "bg-red-50 text-red-800" : "bg-sky-50 text-sky-900"}`}
        >
          {error ?? notice}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="flex items-end gap-2 border-t border-line bg-card p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <label htmlFor="jawaban" className="sr-only">
          Jawabanmu
        </label>
        <textarea
          id="jawaban"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          rows={1}
          placeholder={assessing ? "Tutor sedang menilai…" : streaming ? "Tutor sedang mengetik…" : "Tulis jawabanmu…"}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-line bg-background px-3 py-2.5"
        />
        <Button type="submit" disabled={!draft.trim() || streaming || sending || ending || assessing}>
          Kirim
        </Button>
      </form>
    </div>
  );
}

function SesiFromParams() {
  const { id } = useParams<{ id: string }>();
  return <ChatRoom sid={id} />;
}

export default function SesiPage() {
  // Rute dinamis: hook URL (useParams/usePathname) harus berada di dalam Suspense
  return (
    <Suspense fallback={<Spinner label="Menyiapkan sesi…" />}>
      <AppShell hideNav>
        <SesiFromParams />
      </AppShell>
    </Suspense>
  );
}
