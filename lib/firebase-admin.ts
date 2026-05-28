import { cert, getApps, initializeApp, App } from "firebase-admin/app";
import { getFirestore, Firestore } from "firebase-admin/firestore";

let adminApp: App | null = null;

function init(): App {
  if (adminApp) return adminApp;
  const existing = getApps()[0];
  if (existing) {
    adminApp = existing;
    return existing;
  }
  const raw = process.env.FIREBASE_ADMIN_KEY;
  if (!raw) {
    throw new Error("FIREBASE_ADMIN_KEY is not set");
  }
  const serviceAccount = JSON.parse(
    raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf-8"),
  );
  adminApp = initializeApp({ credential: cert(serviceAccount) });
  return adminApp;
}

export function adminDb(): Firestore {
  return getFirestore(init());
}
