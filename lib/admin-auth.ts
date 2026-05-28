// Admin authentication helpers.
//
// Pattern: client passes a Firebase ID token in the Authorization header. Server verifies
// the token, then checks the email against ADMIN_EMAILS env (comma-separated). This avoids
// having to mint custom claims for v1.5; we'll move to claims if the admin set grows.

import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { adminDb } from "./firebase-admin";

export interface AdminPrincipal {
  uid: string;
  email: string;
}

export function adminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS ?? "";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return adminEmails().includes(email.toLowerCase());
}

export async function requireAdmin(req: NextRequest): Promise<AdminPrincipal | NextResponse> {
  const authHeader = req.headers.get("authorization") || "";
  const m = /^Bearer\s+(.+)$/.exec(authHeader);
  if (!m) {
    return NextResponse.json({ error: "Missing Authorization header" }, { status: 401 });
  }
  // Force adminDb() init so getAuth() can find the same default app.
  adminDb();
  let decoded;
  try {
    decoded = await getAuth().verifyIdToken(m[1]);
  } catch {
    return NextResponse.json({ error: "Invalid ID token" }, { status: 401 });
  }
  const email = decoded.email ?? null;
  if (!isAdminEmail(email)) {
    return NextResponse.json({ error: "Not an admin user" }, { status: 403 });
  }
  return { uid: decoded.uid, email: email as string };
}
