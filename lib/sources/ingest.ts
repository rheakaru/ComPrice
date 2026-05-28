// Shared ingestion helpers — used by CLI runners and /api/ingest/* routes.
// Writes records to /prices in batches (idempotent via deterministic doc IDs) and tracks
// the run in /ingest_runs.

import { adminDb } from "../firebase-admin";
import { confidenceFor, SourceType, WholesalePriceRecord } from "./types";
import type { PriceDoc } from "@/types/server";
import { Timestamp, FieldValue } from "firebase-admin/firestore";

function priceDocId(r: WholesalePriceRecord): string {
  const dateIso = r.arrival_date.toISOString().slice(0, 10);
  return [
    r.source,
    r.market_id,
    r.commodity_id,
    dateIso,
    (r.variety || "_").replace(/[^A-Za-z0-9]/g, "").slice(0, 24),
    (r.grade || "_").replace(/[^A-Za-z0-9]/g, "").slice(0, 12),
  ].join("__");
}

function toDoc(r: WholesalePriceRecord): PriceDoc {
  return {
    source: r.source,
    source_record_id: r.source_record_id,
    market_id: r.market_id,
    market_name: r.market_name,
    state: r.state,
    district: r.district,
    commodity: r.commodity,
    commodity_id: r.commodity_id,
    variety: r.variety,
    grade: r.grade,
    arrival_date: Timestamp.fromDate(r.arrival_date),
    min_price: r.min_price,
    max_price: r.max_price,
    modal_price: r.modal_price,
    arrivals_quintals: r.arrivals_quintals,
    confidence: confidenceFor(r.source),
    raw: r.raw,
    ingested_at: Timestamp.fromDate(r.ingested_at),
  };
}

const BATCH_SIZE = 400;

export async function writeRecords(records: WholesalePriceRecord[]): Promise<number> {
  if (records.length === 0) return 0;
  const db = adminDb();
  let written = 0;
  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const slice = records.slice(i, i + BATCH_SIZE);
    const batch = db.batch();
    for (const r of slice) {
      batch.set(db.collection("prices").doc(priceDocId(r)), toDoc(r));
    }
    await batch.commit();
    written += slice.length;
  }
  return written;
}

export interface IngestRunHandle {
  id: string;
  finish(opts: { status: "success" | "partial" | "failed"; recordsIngested: number; errors?: string[] }): Promise<void>;
}

export async function startIngestRun(
  source: SourceType,
  scope: Record<string, string | number | null> = {},
): Promise<IngestRunHandle> {
  const db = adminDb();
  const ref = db.collection("ingest_runs").doc();
  await ref.set({
    source,
    started_at: FieldValue.serverTimestamp(),
    completed_at: null,
    status: "running",
    records_ingested: 0,
    errors: [],
    scope,
  });
  return {
    id: ref.id,
    async finish({ status, recordsIngested, errors = [] }) {
      await ref.update({
        completed_at: FieldValue.serverTimestamp(),
        status,
        records_ingested: recordsIngested,
        errors,
      });
    },
  };
}
