"use client";
import * as React from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as fbSignOut,
  User,
} from "firebase/auth";
import { useRouter } from "next/navigation";
import { clientAuth } from "@/lib/firebase-client";

interface AuthCtx {
  user: User | null;
  loading: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Returns a fresh ID token for backend auth, or null if not signed in. */
  getIdToken: () => Promise<string | null>;
}

const Ctx = React.createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(true);
  const router = useRouter();

  React.useEffect(() => {
    const unsub = onAuthStateChanged(clientAuth(), (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const signIn = React.useCallback(async () => {
    await signInWithPopup(clientAuth(), new GoogleAuthProvider());
    router.push("/");
  }, [router]);

  const signOut = React.useCallback(async () => {
    await fbSignOut(clientAuth());
    router.push("/login");
  }, [router]);

  const getIdToken = React.useCallback(async () => {
    const u = clientAuth().currentUser;
    return u ? u.getIdToken() : null;
  }, []);

  return <Ctx.Provider value={{ user, loading, signIn, signOut, getIdToken }}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const v = React.useContext(Ctx);
  if (!v) throw new Error("useAuth must be inside AuthProvider");
  return v;
}

// Wrap any page that requires auth. While loading, renders null. If unauth, redirects.
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);
  if (loading || !user) return null;
  return <>{children}</>;
}
