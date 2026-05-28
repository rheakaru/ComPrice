// Server-only Firestore document shapes. Do NOT import from client components — these
// reference firebase-admin's FirebaseFirestore.Timestamp namespace which isn't bundled
// for the browser.

import type { Timestamp } from "firebase-admin/firestore";

import type { Confidence, SourceType } from "@/lib/sources/types";

// /prices/{priceId} — written by ingest cron jobs.
// PriceId convention: `${source}_${marketId}_${commodityId}_${arrivalDateIso}_${variety||'_'}`
// so re-ingests are idempotent.
export interface PriceDoc {
  source: SourceType;
  source_record_id: string;
  market_id: string;
  market_name: string;
  state: string;
  district: string;
  commodity: string;
  commodity_id: string;
  variety: string | null;
  grade: string | null;
  arrival_date: Timestamp;
  min_price: number | null;
  max_price: number | null;
  modal_price: number;
  arrivals_quintals: number | null;
  confidence: Confidence;
  raw: Record<string, unknown>;
  ingested_at: Timestamp;
}

// /ingest_runs/{runId} — one doc per cron invocation.
export interface IngestRunDoc {
  source: SourceType;
  started_at: Timestamp;
  completed_at: Timestamp | null;
  status: "running" | "success" | "partial" | "failed";
  records_ingested: number;
  errors: string[];
  /** Optional context — e.g., the state slice processed in a fan-out invocation. */
  scope?: Record<string, string | number | null>;
}

export function priceDocId(p: {
  source: SourceType;
  market_id: string;
  commodity_id: string;
  arrival_date_iso: string;
  variety: string | null;
}): string {
  return [
    p.source,
    p.market_id,
    p.commodity_id,
    p.arrival_date_iso,
    p.variety || "_",
  ].join("__");
}
