"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";

export function Spinner({ label = "Memuat…" }: { label?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center gap-3 p-10 text-muted" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-accent" />
      <span>{label}</span>
    </div>
  );
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  const styles = {
    primary: "bg-accent text-white hover:bg-accent-strong disabled:bg-line disabled:text-muted",
    ghost: "border border-line bg-card text-foreground hover:border-accent disabled:opacity-50",
    danger: "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50",
  }[variant];
  return (
    <button
      className={`min-h-11 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${styles} ${className}`}
      {...props}
    />
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-card p-4 ${className}`}>{children}</div>;
}

const NAV = [
  { href: "/belajar", label: "Belajar", icon: "💬" },
  { href: "/bank", label: "Bank", icon: "📒" },
  { href: "/materiku", label: "Materiku", icon: "📄" },
  { href: "/pengaturan", label: "Akun", icon: "⚙️" },
];

/**
 * Pembungkus halaman yang butuh login + profil.
 * Belum login → ke "/", belum onboarding → ke "/onboarding".
 */
export function AppShell({
  children,
  title,
  hideNav = false,
}: {
  children: React.ReactNode;
  title?: string;
  hideNav?: boolean;
}) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/");
    else if (!profile?.onboarded) router.replace("/onboarding");
  }, [loading, user, profile, router]);

  if (loading || !user || !profile?.onboarded) return <Spinner />;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
      {title && (
        <header className="sticky top-0 z-10 border-b border-line bg-background/90 px-4 py-3 backdrop-blur">
          <h1 className="text-lg font-bold">{title}</h1>
        </header>
      )}
      <main className={`flex flex-1 flex-col ${hideNav ? "" : "pb-20"}`}>{children}</main>
      {!hideNav && (
        <nav
          aria-label="Navigasi utama"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card pb-[env(safe-area-inset-bottom)]"
        >
          <ul className="mx-auto grid max-w-xl grid-cols-4">
            {NAV.map((n) => {
              const active = pathname.startsWith(n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs ${
                      active ? "font-semibold text-accent-strong" : "text-muted"
                    }`}
                  >
                    <span aria-hidden className="text-lg leading-none">
                      {n.icon}
                    </span>
                    {n.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}

/** Render **tebal**, *miring*, dan baris baru dari balasan tutor tanpa library markdown. */
export function RichText({ text }: { text: string }) {
  return <span className="whitespace-pre-wrap break-words">{renderInline(text)}</span>;
}

function renderInline(text: string, keyPrefix = ""): React.ReactNode[] {
  // Tebal dulu (boleh berisi *miring* di dalamnya), lalu miring.
  const parts = text.split(/(\*\*[^\n]+?\*\*|\*[^*\n]+?\*)/g);
  return parts.map((p, i) => {
    const key = `${keyPrefix}${i}`;
    if (p.length > 4 && p.startsWith("**") && p.endsWith("**")) {
      return <strong key={key}>{renderInline(p.slice(2, -2), `${key}-`)}</strong>;
    }
    if (p.length > 2 && p.startsWith("*") && p.endsWith("*")) {
      return <em key={key}>{p.slice(1, -1)}</em>;
    }
    return p;
  });
}
