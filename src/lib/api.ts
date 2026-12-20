"use client";

import { fb } from "./firebase";
import type { AnalyzeRequest, AnalyzeResult, ChatRequest, ChatMessage, SummarizeResult } from "./types";

async function authHeaders(): Promise<Record<string, string>> {
  const user = fb().auth.currentUser;
  if (!user) throw new Error("Belum login");
  const token = await user.getIdToken();
  return { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
}

async function errorText(res: Response) {
  try {
    const data = await res.json();
    return data.error ?? `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

/** Stream balasan tutor. onDelta dipanggil untuk setiap potongan teks. */
export async function streamChat(
  body: ChatRequest,
  onDelta: (text: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(await errorText(res));

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let full = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    full += chunk;
    onDelta(chunk);
  }
  return full;
}

export async function analyzeAnswer(body: AnalyzeRequest): Promise<AnalyzeResult> {
  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await errorText(res));
  return res.json();
}

export async function summarizeSession(messages: ChatMessage[]): Promise<SummarizeResult> {
  const res = await fetch("/api/summarize", {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    }),
  });
  if (!res.ok) throw new Error(await errorText(res));
  return res.json();
}
