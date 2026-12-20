"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type CollectionReference,
} from "firebase/firestore";
import { fb } from "./firebase";
import { applyVerdict, emptyStats } from "./levels";
import type {
  AnalyzeResult,
  ChatMessage,
  Focus,
  Goal,
  Level,
  Material,
  Mistake,
  Profile,
  Session,
  Skill,
  Vocab,
} from "./types";

// Semua data user disimpan di bawah users/{uid}/..., dikunci oleh firestore.rules.
const userDoc = (uid: string) => doc(fb().db, "users", uid);
const sub = (uid: string, name: string) => collection(fb().db, "users", uid, name);
const messagesCol = (uid: string, sid: string) =>
  collection(fb().db, "users", uid, "sessions", sid, "messages");

// ---------- Profil ----------

export async function getProfile(uid: string): Promise<Profile | null> {
  const snap = await getDoc(userDoc(uid));
  return snap.exists() ? (snap.data() as Profile) : null;
}

export async function createProfile(
  uid: string,
  displayName: string,
  goal: Goal,
  levels: Record<Skill, Level>,
): Promise<Profile> {
  const profile: Profile = {
    displayName,
    goal,
    levels,
    stats: emptyStats(),
    onboarded: true,
    createdAt: Date.now(),
  };
  await setDoc(userDoc(uid), profile);
  return profile;
}

// ---------- Sesi & pesan ----------

export async function createSession(
  uid: string,
  focus: Focus,
  materialId: string | null,
): Promise<string> {
  const now = Date.now();
  const ref = await addDoc(sub(uid, "sessions"), {
    title: "Sesi baru",
    summary: "",
    focus,
    materialId,
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}

export async function getSession(uid: string, sid: string): Promise<Session | null> {
  const snap = await getDoc(doc(sub(uid, "sessions"), sid));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Session) : null;
}

export async function listSessions(uid: string, max = 30): Promise<Session[]> {
  const snap = await getDocs(query(sub(uid, "sessions"), orderBy("updatedAt", "desc"), limit(max)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Session);
}

export async function updateSession(uid: string, sid: string, data: Partial<Session>) {
  await updateDoc(doc(sub(uid, "sessions"), sid), { ...data, updatedAt: Date.now() });
}

export async function listMessages(uid: string, sid: string): Promise<ChatMessage[]> {
  const snap = await getDocs(query(messagesCol(uid, sid), orderBy("createdAt", "asc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ChatMessage);
}

export async function addMessage(uid: string, sid: string, msg: ChatMessage): Promise<string> {
  const { id: _ignored, ...data } = msg;
  void _ignored;
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
  const ref = await addDoc(messagesCol(uid, sid), clean);
  await updateDoc(doc(sub(uid, "sessions"), sid), { updatedAt: Date.now() });
  return ref.id;
}

export async function setMessageVerdict(uid: string, sid: string, mid: string, verdict: string) {
  await updateDoc(doc(messagesCol(uid, sid), mid), { verdict });
}

// ---------- Bank kesalahan & kosakata ----------

export async function listMistakes(uid: string, onlyOpen = false): Promise<Mistake[]> {
  const base = sub(uid, "mistakes");
  // Filter + sort di klien supaya tidak perlu composite index Firestore
  const q = onlyOpen ? query(base, where("resolved", "==", false)) : base;
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as Mistake)
    .sort((a, b) => (onlyOpen ? a.createdAt - b.createdAt : b.createdAt - a.createdAt));
}

export async function setMistakeResolved(uid: string, id: string, resolved: boolean) {
  await updateDoc(doc(sub(uid, "mistakes"), id), { resolved });
}

export async function deleteMistake(uid: string, id: string) {
  await deleteDoc(doc(sub(uid, "mistakes"), id));
}

export async function listVocab(uid: string): Promise<Vocab[]> {
  const snap = await getDocs(query(sub(uid, "vocab"), orderBy("createdAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Vocab);
}

export async function deleteVocab(uid: string, id: string) {
  await deleteDoc(doc(sub(uid, "vocab"), id));
}

/**
 * Simpan hasil analisis satu jawaban: kesalahan baru, kosakata baru,
 * kesalahan lama yang sudah dikuasai, dan penyesuaian level skill.
 * Mengembalikan profil terbaru dan info naik/turun level.
 */
export async function saveAnalysis(
  uid: string,
  profile: Profile,
  result: AnalyzeResult,
): Promise<{ profile: Profile; changed: "naik" | "turun" | null }> {
  const now = Date.now();
  const batch = writeBatch(fb().db);

  for (const m of result.mistakes) {
    batch.set(doc(sub(uid, "mistakes")), {
      skill: result.skill,
      wrong: m.wrong,
      correct: m.correct,
      explanation: m.explanation,
      createdAt: now,
      resolved: false,
    });
  }

  // Hindari kosakata dobel (cek kata yang sama, huruf kecil)
  const existing = new Set((await listVocab(uid)).map((v) => v.word.trim().toLowerCase()));
  for (const v of result.vocab) {
    const key = v.word.trim().toLowerCase();
    if (!key || existing.has(key)) continue;
    existing.add(key);
    batch.set(doc(sub(uid, "vocab")), { ...v, createdAt: now });
  }

  for (const id of result.resolvedMistakeIds) {
    batch.update(doc(sub(uid, "mistakes"), id), { resolved: true });
  }

  const skill = result.skill;
  const { level, stat, changed } = applyVerdict(
    profile.levels[skill],
    profile.stats?.[skill] ?? { correct: 0, wrong: 0, streak: 0 },
    result.verdict,
  );
  const next: Profile = {
    ...profile,
    levels: { ...profile.levels, [skill]: level },
    stats: { ...emptyStats(), ...profile.stats, [skill]: stat },
  };
  batch.update(userDoc(uid), { levels: next.levels, stats: next.stats });

  await batch.commit();
  return { profile: next, changed };
}

// ---------- Materiku ----------

export async function listMaterials(uid: string): Promise<Material[]> {
  const snap = await getDocs(query(sub(uid, "materials"), orderBy("createdAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Material);
}

export async function getMaterial(uid: string, id: string): Promise<Material | null> {
  const snap = await getDoc(doc(sub(uid, "materials"), id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Material) : null;
}

export async function saveMaterial(uid: string, title: string, content: string, id?: string) {
  if (id) {
    await updateDoc(doc(sub(uid, "materials"), id), { title, content });
    return id;
  }
  const ref = await addDoc(sub(uid, "materials"), { title, content, createdAt: Date.now() });
  return ref.id;
}

export async function deleteMaterial(uid: string, id: string) {
  await deleteDoc(doc(sub(uid, "materials"), id));
}

// ---------- Kontrol data ----------

async function deleteAllIn(col: CollectionReference) {
  const snap = await getDocs(col);
  // Batch Firestore maksimal 500 operasi
  for (let i = 0; i < snap.docs.length; i += 450) {
    const batch = writeBatch(fb().db);
    snap.docs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

export async function deleteHistory(uid: string) {
  const sessions = await getDocs(sub(uid, "sessions"));
  for (const s of sessions.docs) {
    await deleteAllIn(messagesCol(uid, s.id));
  }
  await deleteAllIn(sub(uid, "sessions"));
}

export async function deleteBank(uid: string) {
  await deleteAllIn(sub(uid, "mistakes"));
  await deleteAllIn(sub(uid, "vocab"));
}

export async function deleteAllUserData(uid: string) {
  await deleteHistory(uid);
  await deleteBank(uid);
  await deleteAllIn(sub(uid, "materials"));
  await deleteDoc(userDoc(uid));
}
