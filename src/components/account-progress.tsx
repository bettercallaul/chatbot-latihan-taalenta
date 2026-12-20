import { accountProgress } from "@/lib/xp";

export function AccountProgress({ xp = 0, compact = false, earned = 0 }: {
  xp?: number;
  compact?: boolean;
  earned?: number;
}) {
  const { level, rank, remaining, percent } = accountProgress(xp);
  const promoted = earned > 0 && accountProgress(xp - earned).level < level;
  return (
    <section aria-label="Level akun" className={compact
      ? "border-b border-line bg-card px-4 py-2 text-xs"
      : "rounded-2xl bg-foreground p-4 text-sm text-white"}>
      <div className="flex items-center justify-between gap-2 font-semibold">
        <span>Level {level} · {rank}</span>
        <span className="tabular-nums">{xp.toLocaleString("id-ID")} XP</span>
      </div>
      <div role="progressbar" aria-label="Progres level akun" aria-valuenow={Math.round(percent)}
        className={`my-1.5 overflow-hidden rounded-full ${compact ? "h-1.5 bg-line" : "h-2 bg-white/20"}`}>
        <div className="h-full rounded-full bg-accent motion-safe:transition-all motion-safe:duration-500"
          style={{ width: percent + "%" }} />
      </div>
      <div className="flex justify-between gap-2 text-xs" aria-live="polite">
        <span>{remaining ? `${remaining} XP lagi ke level ${level + 1}` : "Level tertinggi tercapai"}</span>
        {earned > 0 && <strong key={xp} className={`xp-reward ${compact ? "text-emerald-700" : "text-emerald-300"}`}>
          {promoted && "🎉 Naik level! "}+{earned} XP
        </strong>}
      </div>
      {!compact && <details className="mt-3 text-xs text-slate-200">
        <summary className="cursor-pointer">Cara mendapat XP</summary>
        <p className="mt-2 leading-relaxed">Jawaban benar +10 XP, hampir benar +5 XP, dan setiap kesalahan lama yang diperbaiki +5 XP. Tekan Selesai setelah tutor menilai jawabanmu untuk mendapat +20 XP sekali per sesi.</p>
      </details>}
    </section>
  );
}
