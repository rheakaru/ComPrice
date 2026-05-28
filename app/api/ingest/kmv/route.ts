// Cron-triggered KMV ingest. Cloud Scheduler hits this once per day.
//
// Requires X-Ingest-Token header matching INGEST_SECRET_TOKEN. Returns the same summary
// the CLI prints, plus the run id, so the scheduler invocation logs are auditable.
//
// Per SCRAPING_POLICY.md: ≤ once per day, 2-second delay between requests, identifies as
// ComPrice/1.0 in the User-Agent. Honor KMV_SCRAPING_ENABLED gate.

import { NextRequest, NextResponse } from "next/server";
import { scrapeRecent } from "@/lib/sources/kmv";
import { startIngestRun, writeRecords } from "@/lib/sources/ingest";
import { loadKmvOverrides } from "@/lib/sources/kmv-overrides";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // give it room — the multi-day scrape with 2s delays adds up

function unauthorized(): NextResponse {
  return NextResponse.json({ error: "unauthorized" }, { status: 401 });
}

function checkToken(req: NextRequest): boolean {
  const expected = process.env.INGEST_SECRET_TOKEN;
  if (!expected) return false; // misconfigured → reject
  return req.headers.get("x-ingest-token") === expected;
}

export async function POST(req: NextRequest) {
  if (!checkToken(req)) return unauthorized();
  if (process.env.KMV_SCRAPING_ENABLED !== "true") {
    return NextResponse.json(
      { skipped: true, reason: "KMV_SCRAPING_ENABLED is not 'true'" },
      { status: 200 },
    );
  }

  const url = new URL(req.url);
  const days = Math.min(Math.max(Number(url.searchParams.get("days") ?? "1"), 1), 7);

  const run = await startIngestRun("kmv", { days });
  try {
    const overrides = await loadKmvOverrides();
    const { records, summary } = await scrapeRecent(days, overrides);
    const written = await writeRecords(records);
    const status = Object.keys(summary.errorsByDate).length > 0 ? "partial" : "success";
    await run.finish({
      status,
      recordsIngested: written,
      errors: Object.entries(summary.errorsByDate).map(([d, msg]) => `${d}: ${msg}`),
    });
    return NextResponse.json({ runId: run.id, status, summary, written });
  } catch (err) {
    await run.finish({ status: "failed", recordsIngested: 0, errors: [(err as Error).message] });
    return NextResponse.json({ error: (err as Error).message, runId: run.id }, { status: 500 });
  }
}

// Allow GET as a no-op health probe — scheduler health checks need a 200 without scraping.
export async function GET(req: NextRequest) {
  if (!checkToken(req)) return unauthorized();
  return NextResponse.json({ ok: true, source: "kmv", enabled: process.env.KMV_SCRAPING_ENABLED === "true" });
}
