// Wholesale price source abstraction.
//
// Every external data source (Agmarknet, eNAM, KMV, NCDEX) implements PriceSource.
// fetchRecent() reads from Firestore /prices where source=<this>; the actual scraping/
// fetching lives in cron-triggered ingest endpoints, NOT in user request paths.
// This keeps reads fast and avoids partial-failure UX problems.

export type SourceType = "agmarknet" | "enam" | "kmv" | "ncdex";

export type Confidence = "high" | "medium" | "low";

export interface WholesalePriceRecord {
  source: SourceType;
  /** Unique within the source. Used for dedupe on re-ingest. */
  source_record_id: string;
  /** Our internal slug: state-district-market */
  market_id: string;
  market_name: string;
  state: string;
  district: string;
  /** Canonicalized (see lib/commodity-aliases.ts) */
  commodity: string;
  commodity_id: string;
  variety: string | null;
  grade: string | null;
  arrival_date: Date;
  min_price: number | null;
  max_price: number | null;
  modal_price: number;
  /** Volume in quintals. eNAM and KMV usually have this; Agmarknet does not. */
  arrivals_quintals: number | null;
  /** Original payload for debugging / future re-parse. */
  raw: Record<string, unknown>;
  ingested_at: Date;
}

export interface FetchOpts {
  state?: string;
  /** Canonicalized commodity name (e.g. "Tomato", not "tomatoes"). */
  commodity?: string;
  /** Look back this many days from now. Defaults to 30. */
  sinceDays?: number;
  /** Optional cap. */
  limit?: number;
}

export interface PriceSource {
  readonly type: SourceType;
  readonly name: string;
  /** Has the operator turned this source on via env? */
  isEnabled(): boolean;
  /** Read recent records from Firestore. NEVER hits the upstream from this method. */
  fetchRecent(opts: FetchOpts): Promise<WholesalePriceRecord[]>;
}

// Source ranking when multiple sources have data for the same market+commodity+date.
// Higher index = higher confidence. Tied dates pick the highest-ranked source.
export const SOURCE_RANK: Record<SourceType, number> = {
  ncdex: 4,
  kmv: 3,
  enam: 2,
  agmarknet: 1,
};

export function confidenceFor(source: SourceType): Confidence {
  const r = SOURCE_RANK[source];
  if (r >= 3) return "high";
  if (r >= 2) return "medium";
  return "low";
}
