"use client";
import * as React from "react";
import { useAuth } from "./AuthProvider";

interface MeState {
  email: string | null;
  isAdmin: boolean;
  loading: boolean;
}

/**
 * Calls /api/me with the current ID token to determine whether this user is an admin.
 * Lazily refreshes when the user changes. Returns { email, isAdmin, loading }.
 */
export function useMe(): MeState {
  const { user, getIdToken } = useAuth();
  const [state, setState] = React.useState<MeState>({ email: null, isAdmin: false, loading: true });

  React.useEffect(() => {
    let cancelled = false;
    if (!user) {
      setState({ email: null, isAdmin: false, loading: false });
      return;
    }
    (async () => {
      const token = await getIdToken();
      if (!token) {
        if (!cancelled) setState({ email: null, isAdmin: false, loading: false });
        return;
      }
      try {
        const res = await fetch("/api/me", { headers: { Authorization: `Bearer ${token}` } });
        const json = (await res.json()) as { email: string | null; isAdmin: boolean };
        if (!cancelled) setState({ ...json, loading: false });
      } catch {
        if (!cancelled) setState({ email: user.email ?? null, isAdmin: false, loading: false });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, getIdToken]);

  return state;
}
