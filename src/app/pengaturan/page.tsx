"use client";

import { deleteUser, reauthenticateWithPopup } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppShell, Button, Card } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { deleteAllUserData, deleteBank, deleteHistory } from "@/lib/db";
import { googleProvider } from "@/lib/firebase";
import { GOALS } from "@/lib/types";

function Pengaturan() {
  const { user, profile, signOut, setProfile } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function run(key: string, confirmText: string, fn: () => Promise<void>, done: string) {
    if (!confirm(confirmText)) return;
    setBusy(key);
    setMessage(null);
    try {
      await fn();
      setMessage(done);
    } catch {
      setMessage("Gagal. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function deleteAccount() {
    if (!user) return;
    if (!confirm("Hapus akun beserta SEMUA data belajarmu? Ini tidak bisa dibatalkan.")) return;
    setBusy("akun");
    try {
      // Firebase meminta login ulang sebelum menghapus akun (tidak perlu untuk tamu)
      if (!user.isAnonymous) await reauthenticateWithPopup(user, googleProvider());
      await deleteAllUserData(user.uid);
      await deleteUser(user);
      setProfile(null);
      router.replace("/");
    } catch {
      setMessage("Akun gagal dihapus. Pastikan login ulang Google selesai, lalu coba lagi.");
      setBusy(null);
    }
  }

  if (!user || !profile) return null;

  return (
    <div className="space-y-4 px-4 py-4">
      <Card className="space-y-1">
        <p className="font-semibold">{profile.displayName}</p>
        <p className="text-sm text-muted">
          {user.isAnonymous ? "Mode tamu: keluar = data tidak bisa dibuka lagi" : user.email}
        </p>
        <p className="text-sm text-muted">Tujuan: {GOALS[profile.goal]}</p>
      </Card>

      <Button variant="ghost" className="w-full" onClick={() => signOut().then(() => router.replace("/"))}>
        Keluar
      </Button>

      <section className="space-y-2">
        <h2 className="font-semibold">Kontrol data</h2>
        <Card className="space-y-3">
          <div className="space-y-1">
            <p className="font-medium">Hapus riwayat chat</p>
            <p className="text-sm text-muted">Semua sesi dan pesan. Level, bank, dan materi tetap ada.</p>
            <Button
              variant="danger"
              disabled={!!busy}
              onClick={() =>
                run("riwayat", "Hapus semua riwayat chat?", () => deleteHistory(user.uid), "Riwayat chat dihapus.")
              }
            >
              {busy === "riwayat" ? "Menghapus…" : "Hapus riwayat"}
            </Button>
          </div>
          <hr className="border-line" />
          <div className="space-y-1">
            <p className="font-medium">Hapus bank kesalahan & kosakata</p>
            <p className="text-sm text-muted">Tutor tidak akan bisa mengulang kesalahan lama.</p>
            <Button
              variant="danger"
              disabled={!!busy}
              onClick={() =>
                run("bank", "Hapus semua kesalahan dan kosakata?", () => deleteBank(user.uid), "Bank dikosongkan.")
              }
            >
              {busy === "bank" ? "Menghapus…" : "Hapus bank"}
            </Button>
          </div>
          <hr className="border-line" />
          <div className="space-y-1">
            <p className="font-medium">Hapus akun</p>
            <p className="text-sm text-muted">Menghapus akun dan seluruh data. Kamu akan diminta login Google ulang.</p>
            <Button variant="danger" disabled={!!busy} onClick={deleteAccount}>
              {busy === "akun" ? "Menghapus…" : "Hapus akun"}
            </Button>
          </div>
        </Card>
        {message && (
          <p role="status" className="text-sm">
            {message}
          </p>
        )}
      </section>
    </div>
  );
}

export default function PengaturanPage() {
  return (
    <AppShell title="Akun & data">
      <Pengaturan />
    </AppShell>
  );
}
