// Agmarknet source — wraps the data.gov.in resource that was the only data feed in v1.
// The legacy `fetchRecords` / `aggregateForGrid` exports are still used by the live grid
// API while we migrate to the unified PriceSource model. AgmarknetSource.fetchRecent()
// is the new path: it reads pre-ingested records from Firestore /prices.

import {
  AgmarknetApiResponse,
  AgmarknetQuery,
  AgmarknetRawRecord,
  PriceRecord,
} from "@/types/agmarknet";
import { canonicalCommodityName, commoditySlug, marketSlug } from "../commodity-aliases";
import { adminDb } from "../firebase-admin";
import { FetchOpts, PriceSource, SourceType, WholesalePriceRecord } from "./types";

const RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070";
const BASE_URL = `https://api.data.gov.in/resource/${RESOURCE_ID}`;

function requireApiKey(): string {
  const key = process.env.DATA_GOV_IN_API_KEY;
  if (!key) {
    throw new Error("DATA_GOV_IN_API_KEY is not set. See .env.local.example.");
  }
  return key;
}

// Agmarknet uses DD/MM/YYYY. Convert ISO -> DD/MM/YYYY for queries.
function isoToDdmmyyyy(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

// Convert DD/MM/YYYY -> ISO yyyy-mm-dd. Returns "" on parse failure rather than throwing,
// so a single bad row never breaks an entire response.
function ddmmyyyyToIso(s: string): string {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s.trim());
  if (!m) return "";
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function toNumber(s: string): number {
  const n = Number(String(s).replace(/[, ]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function buildUrl(query: AgmarknetQuery): string {
  const url = new URL(BASE_URL);
  url.searchParams.set("api-key", requireApiKey());
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", String(query.limit ?? 1000));
  if (query.offset) url.searchParams.set("offset", String(query.offset));

  if (query.commodity) url.searchParams.set("filters[commodity]", query.commodity);
  if (query.state) url.searchParams.set("filters[state]", query.state);
  if (query.district) url.searchParams.set("filters[district]", query.district);
  if (query.market) url.searchParams.set("filters[market]", query.market);
  if (query.variety) url.searchParams.set("filters[variety]", query.variety);
  if (query.arrivalDate) {
    url.searchParams.set("filters[arrival_date]", isoToDdmmyyyy(query.arrivalDate));
  }
  return url.toString();
}

export function normalizeRecord(raw: AgmarknetRawRecord): PriceRecord {
  const commodity = canonicalCommodityName(raw.commodity);
  return {
    state: raw.state.trim(),
    district: raw.district.trim(),
    market: raw.market.trim(),
    marketId: marketSlug(raw.state, raw.district, raw.market),
    commodity,
    commodityId: commoditySlug(commodity),
    variety: raw.variety?.trim() ?? "",
    grade: raw.grade?.trim() ?? "",
    arrivalDate: ddmmyyyyToIso(raw.arrival_date),
    minPrice: toNumber(raw.min_price),
    maxPrice: toNumber(raw.max_price),
    modalPrice: toNumber(raw.modal_price),
  };
}

export class AgmarknetError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
    this.name = "AgmarknetError";
  }
}

/**
 * Live fetch from data.gov.in. Used by the current grid/detail/basket API routes.
 * Will be deprecated once Agmarknet ingestion is moved to a cron writing /prices.
 */
export async function fetchRecords(query: AgmarknetQuery = {}): Promise<PriceRecord[]> {
  const url = buildUrl(query);
  let res: Response;
  try {
    res = await fetch(url, { next: { revalidate: 0 } });
  } catch (err) {
    throw new AgmarknetError(`Network error reaching data.gov.in: ${(err as Error).message}`);
  }
  if (!res.ok) {
    throw new AgmarknetError(`data.gov.in returned ${res.status}`, res.status);
  }
  const json = (await res.json()) as AgmarknetApiResponse;
  const records = Array.isArray(json.records) ? json.records : [];
  return records
    .map(normalizeRecord)
    .filter((r) => r.arrivalDate && r.modalPrice > 0);
}

export interface MarketGridEntry {
  marketId: string;
  market: string;
  district: string;
  state: string;
  commodity: string;
  commodityId: string;
  modalPrice: number;
  minPrice: number;
  maxPrice: number;
  arrivalDate: string;
  pctChange: number | null;
  varieties: string[];
}

export function aggregateForGrid(records: PriceRecord[]): MarketGridEntry[] {
  const groups = new Map<string, PriceRecord[]>();
  for (const r of records) {
    const key = `${r.marketId}::${r.commodityId}`;
    const arr = groups.get(key) ?? [];
    arr.push(r);
    groups.set(key, arr);
  }

  const out: MarketGridEntry[] = [];
  for (const list of groups.values()) {
    list.sort((a, b) => (a.arrivalDate < b.arrivalDate ? 1 : -1));
    const latestDate = list[0].arrivalDate;
    const latestSameDay = list.filter((r) => r.arrivalDate === latestDate);

    const modal =
      latestSameDay.reduce((sum, r) => sum + r.modalPrice, 0) / latestSameDay.length;
    const min = Math.min(...latestSameDay.map((r) => r.minPrice));
    const max = Math.max(...latestSameDay.map((r) => r.maxPrice));

    const previous = list.find((r) => r.arrivalDate < latestDate);
    const pctChange =
      previous && previous.modalPrice > 0
        ? ((modal - previous.modalPrice) / previous.modalPrice) * 100
        : null;

    const head = list[0];
    out.push({
      marketId: head.marketId,
      market: head.market,
      district: head.district,
      state: head.state,
      commodity: head.commodity,
      commodityId: head.commodityId,
      modalPrice: Math.round(modal),
      minPrice: min,
      maxPrice: max,
      arrivalDate: latestDate,
      pctChange,
      varieties: Array.from(new Set(list.map((r) => r.variety).filter(Boolean))),
    });
  }

  out.sort((a, b) => {
    if (a.arrivalDate !== b.arrivalDate) return a.arrivalDate < b.arrivalDate ? 1 : -1;
    return b.modalPrice - a.modalPrice;
  });
  return out;
}

// ───────────── PriceSource implementation ─────────────

/** Convert a legacy PriceRecord (in-memory normalized shape) to the unified Wholesale shape. */
export function priceRecordToWholesale(p: PriceRecord): WholesalePriceRecord {
  return {
    source: "agmarknet",
    source_record_id: `agmarknet:${p.marketId}:${p.commodityId}:${p.arrivalDate}:${p.variety}`,
    market_id: p.marketId,
    market_name: p.market,
    state: p.state,
    district: p.district,
    commodity: p.commodity,
    commodity_id: p.commodityId,
    variety: p.variety || null,
    grade: p.grade || null,
    arrival_date: new Date(p.arrivalDate + "T00:00:00Z"),
    min_price: p.minPrice || null,
    max_price: p.maxPrice || null,
    modal_price: p.modalPrice,
    arrivals_quintals: null, // data.gov.in resource does not include arrivals
    raw: { ...p },
    ingested_at: new Date(),
  };
}

export class AgmarknetSource implements PriceSource {
  readonly type: SourceType = "agmarknet";
  readonly name = "Agmarknet";

  isEnabled(): boolean {
    // Always enabled — this is the baseline source.
    return Boolean(process.env.DATA_GOV_IN_API_KEY);
  }

  /**
   * Reads pre-ingested records from /prices where source='agmarknet'. For now this is empty
   * (we haven't built the cron yet). Live data still flows through the legacy fetchRecords()
   * call inside the grid API. Once the cron lands, the grid API will switch to fetchRecent().
   */
  async fetchRecent(opts: FetchOpts): Promise<WholesalePriceRecord[]> {
    const sinceDays = opts.sinceDays ?? 30;
    const cutoff = new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000);

    let q: FirebaseFirestore.Query = adminDb()
      .collection("prices")
      .where("source", "==", "agmarknet")
      .where("arrival_date", ">=", cutoff);
    if (opts.state) q = q.where("state", "==", opts.state);
    if (opts.commodity) q = q.where("commodity", "==", opts.commodity);
    if (opts.limit) q = q.limit(opts.limit);

    const snap = await q.get();
    return snap.docs.map((d) => {
      const data = d.data() as Omit<WholesalePriceRecord, "arrival_date" | "ingested_at"> & {
        arrival_date: FirebaseFirestore.Timestamp;
        ingested_at: FirebaseFirestore.Timestamp;
      };
      return {
        ...data,
        arrival_date: data.arrival_date.toDate(),
        ingested_at: data.ingested_at.toDate(),
      };
    });
  }
}
