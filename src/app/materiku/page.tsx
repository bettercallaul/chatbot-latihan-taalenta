"use client";

import { useEffect, useState } from "react";
import { AppShell, Button, Card } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { deleteMaterial, listMaterials, saveMaterial } from "@/lib/db";
import type { Material } from "@/lib/types";

const MAX_CHARS = 12000;

function Materiku() {
  const { user } = useAuth();
  const [items, setItems] = useState<Material[] | null>(null);
  const [editing, setEditing] = useState<Material | "new" | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    listMaterials(user.uid)
      .then(setItems)
      .catch(() => setError("Gagal memuat materi."));
  }, [user]);

  function openEditor(m: Material | "new") {
    setEditing(m);
    setTitle(m === "new" ? "" : m.title);
    setContent(m === "new" ? "" : m.content);
    setError(null);
  }

  async function save() {
    if (!user || !title.trim() || !content.trim()) return;
    setSaving(true);
    try {
      const id = await saveMaterial(user.uid, title.trim(), content.trim(), editing !== "new" ? editing?.id : undefined);
      const saved: Material = {
        id,
        title: title.trim(),
        content: content.trim(),
        createdAt: editing !== "new" && editing ? editing.createdAt : Date.now(),
      };
      setItems((list) => [saved, ...(list ?? []).filter((x) => x.id !== id)]);
      setEditing(null);
    } catch {
      setError("Gagal menyimpan materi.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!user || !confirm("Hapus materi ini?")) return;
    await deleteMaterial(user.uid, id);
    setItems((list) => list?.filter((x) => x.id !== id) ?? list);
  }

  if (editing) {
    return (
      <div className="space-y-4 px-4 py-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">Judul</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={100}
            placeholder="Misal: Email ke klien, Artikel BBC"
            className="min-h-11 w-full rounded-xl border border-line bg-card px-3"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">Isi materi</span>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value.slice(0, MAX_CHARS))}
            rows={12}
            placeholder="Tempel teks bahasa Inggris, catatan kelas, atau daftar kosakata di sini."
            className="w-full rounded-xl border border-line bg-card p-3"
          />
          <span className="block text-right text-xs text-muted">
            {content.length.toLocaleString("id-ID")} / {MAX_CHARS.toLocaleString("id-ID")} karakter
          </span>
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setEditing(null)} className="flex-1">
            Batal
          </Button>
          <Button onClick={save} disabled={saving || !title.trim() || !content.trim()} className="flex-1">
            {saving ? "Menyimpan…" : "Simpan"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 px-4 py-4">
      <p className="text-sm text-muted">
        Simpan teks yang mau kamu pelajari. Saat mulai sesi, pilih materinya dan tutor bakal bikin soal dari situ.
      </p>
      <Button onClick={() => openEditor("new")} className="w-full">
        + Tambah materi
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {items === null ? (
        <p className="text-sm text-muted">Memuat…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted">Belum ada materi.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((m) => (
            <li key={m.id}>
              <Card className="space-y-1.5">
                <p className="font-semibold">{m.title}</p>
                <p className="line-clamp-2 text-sm text-muted">{m.content}</p>
                <div className="flex gap-3 text-sm">
                  <button onClick={() => openEditor(m)} className="min-h-9 text-accent-strong underline">
                    Ubah
                  </button>
                  <button onClick={() => remove(m.id)} className="min-h-9 text-red-700 underline">
                    Hapus
                  </button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function MaterikuPage() {
  return (
    <AppShell title="Materiku">
      <Materiku />
    </AppShell>
  );
}
