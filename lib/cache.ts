import { adminDb } from "./firebase-admin";

interface CacheDoc<T> {
  data: T;
  generated_at: number;
}

export const TTL = {
  GRID: 6 * 60 * 60 * 1000,
  DETAIL: 60 * 60 * 1000,
  BRIEF: 60 * 60 * 1000,
  STATIC_MAP: 90 * 24 * 60 * 60 * 1000,
} as const;

export async function readCache<T>(
  key: string,
  ttlMs: number,
): Promise<{ data: T; generatedAt: number } | null> {
  const snap = await adminDb().collection("cache").doc(key).get();
  if (!snap.exists) return null;
  const doc = snap.data() as CacheDoc<T> | undefined;
  if (!doc) return null;
  if (Date.now() - doc.generated_at > ttlMs) return null;
  return { data: doc.data, generatedAt: doc.generated_at };
}

export async function writeCache<T>(key: string, data: T): Promise<void> {
  await adminDb()
    .collection("cache")
    .doc(key)
    .set({ data, generated_at: Date.now() } satisfies CacheDoc<T>);
}

// Returns the most recent cache entry for a key REGARDLESS of TTL — use as a stale fallback
// when the live API errors. Spec: "Couldn't reach Agmarknet. Showing cached data from {ts}."
export async function readCacheStale<T>(
  key: string,
): Promise<{ data: T; generatedAt: number } | null> {
  const snap = await adminDb().collection("cache").doc(key).get();
  if (!snap.exists) return null;
  const doc = snap.data() as CacheDoc<T> | undefined;
  if (!doc) return null;
  return { data: doc.data, generatedAt: doc.generated_at };
}
