import { NextResponse } from "next/server";
import { envStatus } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ ok: true, env: envStatus(), timestamp: Date.now() });
}
