// Returns { email, isAdmin } for the current user. Used by the client to decide whether to
// render the Admin nav link. Auth via Bearer token in the Authorization header.

import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { adminDb } from "@/lib/firebase-admin";
import { isAdminEmail } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const m = /^Bearer\s+(.+)$/.exec(authHeader);
  if (!m) return NextResponse.json({ email: null, isAdmin: false });
  adminDb();
  try {
    const decoded = await getAuth().verifyIdToken(m[1]);
    const email = decoded.email ?? null;
    return NextResponse.json({ email, isAdmin: isAdminEmail(email) });
  } catch {
    return NextResponse.json({ email: null, isAdmin: false });
  }
}
