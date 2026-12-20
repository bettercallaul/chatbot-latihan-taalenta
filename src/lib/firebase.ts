import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.authDomain,
);

let cached: { app: FirebaseApp; auth: Auth; db: Firestore } | null = null;

/**
 * Inisialisasi Firebase secara lazy, hanya di browser.
 * (Kalau dipanggil saat prerender di server tanpa env, getAuth akan melempar error.)
 */
export function fb() {
  if (cached) return cached;
  if (!firebaseConfigured) {
    throw new Error("Firebase belum dikonfigurasi. Isi NEXT_PUBLIC_FIREBASE_* di .env.local");
  }
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  cached = { app, auth: getAuth(app), db: getFirestore(app) };
  return cached;
}

export function googleProvider() {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  return p;
}
