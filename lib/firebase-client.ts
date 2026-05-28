"use client";
import { FirebaseApp, getApps, initializeApp } from "firebase/app";
import { Auth, getAuth, GoogleAuthProvider } from "firebase/auth";
import { Firestore, getFirestore } from "firebase/firestore";

let app: FirebaseApp | null = null;

function getApp(): FirebaseApp {
  if (app) return app;
  const existing = getApps()[0];
  if (existing) {
    app = existing;
    return existing;
  }
  const raw = process.env.NEXT_PUBLIC_FIREBASE_CONFIG;
  if (!raw) {
    throw new Error("NEXT_PUBLIC_FIREBASE_CONFIG is not set");
  }
  app = initializeApp(JSON.parse(raw));
  return app;
}

export function clientAuth(): Auth {
  return getAuth(getApp());
}

export function clientDb(): Firestore {
  return getFirestore(getApp());
}

export const googleProvider = new GoogleAuthProvider();
