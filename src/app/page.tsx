"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";

export default function LoginPage() {
  const { user, profile, loading, configured, signIn, signInGuest } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading || !user) return;
    router.replace(profile?.onboarded ? "/belajar" : "/onboarding");
  }, [loading, user, profile, router]);

  async function handleSignIn() {
    setError(null);
    setBusy(true);
    try {
      await signIn();
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
        setError("Gagal masuk dengan Google. Coba lagi.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleGuest() {
    setError(null);
    setBusy(true);
    try {
      await signInGuest();
    } catch (e) {
      const code = (e as { code?: string }).code;
      setError(
        code === "auth/admin-restricted-operation" || code === "auth/operation-not-allowed"
          ? "Mode tamu belum aktif. Aktifkan provider Anonymous di Firebase Console → Authentication → Sign-in method."
          : "Gagal masuk sebagai tamu. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading || user) return <Spinner />;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-6 py-12">
      <div className="space-y-3">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-strong">Ngobrol Inggris</p>
        <h1 className="text-3xl font-bold leading-tight">Belajar bahasa Inggris dengan tutor yang balik nanya.</h1>
        <p className="text-muted">
          Bukan ceramah. Tutor AI ini ngasih soal satu per satu, mancing kamu nemu jawabannya sendiri, dan
          ingat kesalahanmu buat diulang di sesi berikutnya. Cukup 10–15 menit sehari.
        </p>
      </div>

      <ul className="space-y-2 text-sm">
        <li>✅ Soal menyesuaikan level kamu per skill</li>
        <li>📒 Bank kesalahan & kosakata otomatis</li>
        <li>📄 Bisa latihan dari teks atau catatanmu sendiri</li>
      </ul>

      {configured ? (
        <div className="space-y-3">
          <Button onClick={handleSignIn} disabled={busy} className="w-full text-base">
            {busy ? "Memproses…" : "Masuk dengan Google"}
          </Button>
          <Button variant="ghost" onClick={handleGuest} disabled={busy} className="w-full">
            Coba tanpa login (mode tamu)
          </Button>
          <p className="text-center text-xs text-muted">
            Data mode tamu hanya tersimpan untuk browser ini.
          </p>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
        </div>
      ) : (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Firebase belum dikonfigurasi. Salin <code>.env.example</code> ke <code>.env.local</code>, isi
          konfigurasi project Firebase-mu, lalu restart <code>bun run dev</code>.
        </div>
      )}
    </main>
  );
}
