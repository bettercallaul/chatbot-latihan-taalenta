# Ngobrol Inggris — chatbot belajar bahasa Inggris mandiri

Web app Next.js (mobile-first) dengan tutor AI bergaya **Socratic**: tutor memberi satu soal per giliran, memancing kamu menemukan jawabannya sendiri, menilai setiap jawaban, dan mengingat kesalahanmu untuk diulang di sesi berikutnya.

## Fitur
- **Login Google** (Firebase Auth)
- **Onboarding**: pilih tujuan belajar dan ikuti tes penempatan 5 soal untuk menentukan level awal per skill
- **Sesi chat Socratic** dengan fokus Grammar, Vocabulary, Reading, Writing, atau Bebas, plus opsi memakai materi sendiri
- **Level adaptif per skill**: naik setelah 3 jawaban benar berturut-turut, turun setelah 2 salah berturut-turut
- **Bank kesalahan & kosakata** terisi otomatis. Tutor membuka sesi dengan soal ulangan dari kesalahan lama, dan kesalahan yang sudah dijawab benar ditandai "dikuasai".
- **Riwayat sesi** dengan judul dan ringkasan otomatis saat sesi diakhiri
- **Materiku**: simpan teks atau catatan untuk dipakai ulang sebagai bahan latihan
- **Kontrol data**: hapus riwayat chat, hapus bank, atau hapus akun

## Stack
Next.js 16 (App Router) · Tailwind 4 · Firebase Auth + Firestore · Gemini API (`gemini-3.5-flash`) lewat `@google/genai`, dipanggil hanya dari server.

## Setup

1. **Buat project Firebase** di https://console.firebase.google.com
   - *Authentication → Sign-in method →* aktifkan **Google**
   - *Firestore Database →* buat database (mode production)
   - *Firestore → Rules →* tempel isi [`firestore.rules`](firestore.rules), lalu Publish
   - *Project settings → General → Your apps →* tambah **Web app**, lalu salin config-nya

2. **Isi env**
   ```powershell
   Copy-Item .env.example .env.local
   ```
   Isi nilai Firebase dan `GEMINI_API_KEY` (https://aistudio.google.com/apikey).

3. **Jalankan**
   ```powershell
   bun install
   bun run dev
   ```
   Buka http://localhost:3000

## Struktur
```
src/
  app/
    page.tsx              login
    onboarding/           tujuan + tes penempatan
    belajar/              dashboard: mulai sesi, level, riwayat
    sesi/[id]/            ruang chat
    bank/                 kesalahan & kosakata
    materiku/             materi sendiri
    pengaturan/           akun & kontrol data
    api/chat              stream balasan tutor
    api/analyze           analisis jawaban → kesalahan, kosakata, verdict (structured output)
    api/summarize         judul + ringkasan sesi
  lib/
    server/prompts.ts     prompt tutor (edit di sini untuk mengubah gaya mengajar)
    db.ts                 semua akses Firestore
    levels.ts             aturan naik/turun level
    placement.ts          5 soal tes penempatan
```

## Data di Firestore
Semua data tersimpan di bawah `users/{uid}` dan hanya bisa diakses pemiliknya:
`users/{uid}` (profil, level, statistik) → `sessions/{id}/messages/{id}`, `mistakes/{id}`, `vocab/{id}`, `materials/{id}`.

## Catatan biaya
Setiap jawaban memicu 2 panggilan Gemini: satu untuk balasan tutor (streaming) dan satu untuk analisis jawaban. Mengakhiri sesi memicu 1 panggilan lagi untuk ringkasan. Server memvalidasi JSON analisis dan ringkasan dengan Zod.
