"use client";

import {
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getProfile } from "./db";
import { fb, firebaseConfigured, googleProvider } from "./firebase";
import type { Profile } from "./types";

type AuthState = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  configured: boolean;
  signIn: () => Promise<void>;
  /** Mode tamu untuk latihan: Firebase Anonymous Auth (uid nyata, data terikat ke browser ini). */
  signInGuest: () => Promise<void>;
  signOut: () => Promise<void>;
  setProfile: (p: Profile | null) => void;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(firebaseConfigured);

  useEffect(() => {
    if (!firebaseConfigured) return;
    return onAuthStateChanged(fb().auth, async (u) => {
      setUser(u);
      setProfile(u ? await getProfile(u.uid).catch(() => null) : null);
      setLoading(false);
    });
  }, []);

  const signIn = useCallback(async () => {
    await signInWithPopup(fb().auth, googleProvider());
  }, []);

  const signInGuest = useCallback(async () => {
    await signInAnonymously(fb().auth);
  }, []);

  const signOut = useCallback(async () => {
    await fbSignOut(fb().auth);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) setProfile(await getProfile(user.uid));
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        configured: firebaseConfigured,
        signIn,
        signInGuest,
        signOut,
        setProfile,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam <AuthProvider>");
  return ctx;
}
