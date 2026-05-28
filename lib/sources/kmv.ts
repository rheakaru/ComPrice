// Karnataka Krishi Marata Vahini (ReMS) — daily APMC reports.
//
// The portal is server-rendered ASP.NET WebForms. We use the State Level Daily Report (radio
// value "S") which returns every commodity × every APMC for one date in a single response.
// One HTTP roundtrip per day, well inside SCRAPING_POLICY.md (≤ once/day, 2s spacing).
//
// KNOWN LIMITATION — CEREALS ONLY (v1.5):
//   The State Level Daily Report's initial render only includes the "Cereals" group
//   (Maize, Paddy, Rice, Wheat, Jowar, Ragi, Bajra, Navane, Sajje). Other groups
//   (Vegetables, Fruits, Flowers, Pulses, Oilseeds, Spices, Dry Fruits) are loaded via
//   ASP.NET AJAX UpdatePanel partial postbacks (X-MicrosoftAjax: Delta=true) which we
//   intentionally don't implement yet — the postback dance is brittle and the static
//   __EVENTVALIDATION rotates per render. For non-cereal Karnataka data we still rely on
//   Agmarknet. Future work: switch to the Commoditywise checkbox-list flow (radio "C")
//   to get full coverage at the cost of ~30 HTTP calls per day instead of 1.
//
// Implementation notes:
//   - The form needs all four hidden inputs (__VIEWSTATE, __VIEWSTATEGENERATOR,
//     __VIEWSTATEENCRYPTED, __EVENTVALIDATION) replayed verbatim. Missing
//     __VIEWSTATEENCRYPTED breaks the MAC.
//   - Date format is dd/MM/yyyy (per CalendarBehavior config). Anything else triggers a
//     hidden window.alert('Please Enter Valid Date') and silently re-renders the form.
//   - On Sundays / portal-down days the report table is empty; treat as "no data".

import * as cheerio from "cheerio";
import { adminDb } from "../firebase-admin";
import { canonicalCommodityName, commoditySlug, marketSlug } from "../commodity-aliases";
import { ApmcRef, resolveKMVMarket } from "./kmv-apmc-mapping";
import {
  Confidence,
  FetchOpts,
  PriceSource,
  SourceType,
  WholesalePriceRecord,
  confidenceFor,
} from "./types";

const BASE_URL = "https://krama.karnataka.gov.in/Reports/Main_rep";
const USER_AGENT = "ComPrice/1.0 (market-intelligence; ops@hoovu.com)";
const REQUEST_DELAY_MS = 2000;

function isoToDDMMYYYY(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

interface ViewStateBundle {
  cookie: string;
  __VIEWSTATE: string;
  __VIEWSTATEGENERATOR: string;
  __VIEWSTATEENCRYPTED: string;
  __EVENTVALIDATION: string;
}

async function bootstrap(): Promise<ViewStateBundle> {
  const res = await fetch(BASE_URL, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`KMV bootstrap GET failed: ${res.status}`);
  const cookieHeader = res.headers.get("set-cookie") ?? "";
  const cookie = cookieHeader.split(";")[0]; // ASP.NET_SessionId=...
  const html = await res.text();
  const $ = cheerio.load(html);
  const get = (n: string) => $(`input[name="${n}"]`).attr("value") ?? "";
  return {
    cookie,
    __VIEWSTATE: get("__VIEWSTATE"),
    __VIEWSTATEGENERATOR: get("__VIEWSTATEGENERATOR"),
    __VIEWSTATEENCRYPTED: get("__VIEWSTATEENCRYPTED"),
    __EVENTVALIDATION: get("__EVENTVALIDATION"),
  };
}

async function fetchStateLevelHtml(dateIso: string): Promise<string> {
  const vs = await bootstrap();
  const fields = new URLSearchParams();
  fields.set("__VIEWSTATE", vs.__VIEWSTATE);
  fields.set("__VIEWSTATEGENERATOR", vs.__VIEWSTATEGENERATOR);
  fields.set("__VIEWSTATEENCRYPTED", vs.__VIEWSTATEENCRYPTED);
  fields.set("__EVENTVALIDATION", vs.__EVENTVALIDATION);
  fields.set("_ctl0:MainContent:RadBtnSel", "S");
  fields.set("_ctl0:MainContent:TxtDate", isoToDDMMYYYY(dateIso));
  fields.set("_ctl0:MainContent:BtnRep", "View Report");

  const res = await fetch(BASE_URL, {
    method: "POST",
    headers: {
      "User-Agent": USER_AGENT,
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: vs.cookie,
      Referer: BASE_URL,
    },
    body: fields.toString(),
  });
  if (!res.ok) throw new Error(`KMV report POST failed: ${res.status}`);
  const html = await res.text();
  if (/window\.alert\('Please Enter Valid Date'\)/.test(html)) {
    throw new Error(`KMV rejected date ${dateIso} as invalid`);
  }
  return html;
}

interface ParsedRow {
  commodity: string;
  variety: string | null;
  grade: string | null;
  market: string;
  arrivalsQuintals: number | null;
  unit: string;
  minPrice: number | null;
  maxPrice: number | null;
  modalPrice: number;
}

const HEADER_CELLS = ["Commodity", "Variety", "Grade", "Market", "Arrival", "Unit", "Min", "Max", "Modal"];
const HEADER_LINE = HEADER_CELLS.join("|").toLowerCase();

function isHeaderRow(cells: string[]): boolean {
  return cells.join("|").toLowerCase() === HEADER_LINE;
}

function isGroupHeaderRow(cells: string[]): boolean {
  // e.g. "Group: Cereals (Prices in Rs)" → single cell, starts with "Group:"
  return cells.length === 1 && /^Group:/i.test(cells[0]);
}

function parseNumberOrNull(s: string): number | null {
  const cleaned = s.replace(/[, ]/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function parseKMVStateReport(html: string): ParsedRow[] {
  const $ = cheerio.load(html);
  const rows: ParsedRow[] = [];

  // The page has a wrapper table containing the data table. We pick the inner table that
  // has the column headers we expect — index varies if the layout shifts, so be defensive.
  // Tracking by raw HTML element pointer avoids cheerio type-narrowing issues.
  let bestEl: unknown = null;
  let bestRowCount = Infinity;
  $("table").each((_, t) => {
    const $t = $(t);
    const headerRow = $t
      .find("tr")
      .toArray()
      .find((r) => {
        const cells = $(r)
          .find("th,td")
          .map((__, c) => $(c).text().trim().replace(/\s+/g, " "))
          .get();
        return isHeaderRow(cells);
      });
    const rowCount = $t.find("tr").length;
    if (headerRow && rowCount < bestRowCount) {
      bestEl = t;
      bestRowCount = rowCount;
    }
  });
  if (!bestEl) return rows;

  $(bestEl as Parameters<typeof $>[0]).find("tr").each((_, r) => {
    const cells = $(r)
      .find("th,td")
      .map((__, c) => $(c).text().trim().replace(/\s+/g, " "))
      .get();
    if (cells.length === 0) return;
    if (isHeaderRow(cells) || isGroupHeaderRow(cells)) return;
    if (cells.length < 9) return;

    // Cells: Commodity, Variety, Grade, Market, Arrival, Unit, Min, Max, Modal
    const [commodity, variety, grade, market, arrival, unit, min, max, modal] = cells;
    const modalNum = parseNumberOrNull(modal);
    if (modalNum == null || modalNum <= 0) return;

    rows.push({
      commodity: commodity.trim(),
      variety: variety.trim() || null,
      grade: grade.trim() || null,
      market: market.trim(),
      arrivalsQuintals: parseNumberOrNull(arrival),
      unit: unit.trim(),
      minPrice: parseNumberOrNull(min),
      maxPrice: parseNumberOrNull(max),
      modalPrice: modalNum,
    });
  });

  return rows;
}

function rowToWholesale(
  row: ParsedRow,
  dateIso: string,
  overrides: Map<string, ApmcRef>,
): WholesalePriceRecord {
  const commodity = canonicalCommodityName(row.commodity);
  const commodityId = commoditySlug(commodity);
  const ref = resolveKMVMarket(row.market, overrides);
  const market_id = marketSlug(ref.state, ref.district, ref.marketName);

  return {
    source: "kmv",
    source_record_id: `kmv:${market_id}:${commodityId}:${dateIso}:${(row.variety || "_").slice(0, 32)}:${(row.grade || "_").slice(0, 16)}`,
    market_id,
    market_name: ref.marketName,
    state: ref.state,
    district: ref.district,
    commodity,
    commodity_id: commodityId,
    variety: row.variety,
    grade: row.grade,
    arrival_date: new Date(`${dateIso}T00:00:00Z`),
    min_price: row.minPrice,
    max_price: row.maxPrice,
    modal_price: row.modalPrice,
    arrivals_quintals: row.arrivalsQuintals,
    raw: { ...row },
    ingested_at: new Date(),
  };
}

/** Scrapes the State Level Daily Report for one date. Returns normalized records. */
export async function scrapeStateLevelReport(
  dateIso: string,
  overrides: Map<string, ApmcRef> = new Map(),
): Promise<WholesalePriceRecord[]> {
  const html = await fetchStateLevelHtml(dateIso);
  const parsed = parseKMVStateReport(html);
  return parsed.map((r) => rowToWholesale(r, dateIso, overrides));
}

export interface IngestSummary {
  dates: string[];
  recordsByDate: Record<string, number>;
  totalRecords: number;
  errorsByDate: Record<string, string>;
}

/**
 * Scrapes the last `days` days (skipping today, since end-of-day data isn't ready yet),
 * with a 2s delay between requests. Returns all records and per-date counts.
 * Does NOT write to Firestore — that's the caller's job.
 */
export async function scrapeRecent(
  days = 3,
  overrides: Map<string, ApmcRef> = new Map(),
): Promise<{ records: WholesalePriceRecord[]; summary: IngestSummary }> {
  const today = new Date();
  const records: WholesalePriceRecord[] = [];
  const summary: IngestSummary = { dates: [], recordsByDate: {}, totalRecords: 0, errorsByDate: {} };

  for (let offset = 1; offset <= days; offset++) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - offset);
    const iso = d.toISOString().slice(0, 10);
    summary.dates.push(iso);
    try {
      if (offset > 1) await new Promise((res) => setTimeout(res, REQUEST_DELAY_MS));
      const recs = await scrapeStateLevelReport(iso, overrides);
      records.push(...recs);
      summary.recordsByDate[iso] = recs.length;
    } catch (err) {
      summary.errorsByDate[iso] = (err as Error).message;
      summary.recordsByDate[iso] = 0;
    }
  }
  summary.totalRecords = records.length;
  return { records, summary };
}

// ───────────── PriceSource implementation ─────────────

export class KMVSource implements PriceSource {
  readonly type: SourceType = "kmv";
  readonly name = "Krishi Marata Vahini";
  readonly confidence: Confidence = confidenceFor("kmv");

  isEnabled(): boolean {
    return process.env.KMV_SCRAPING_ENABLED === "true";
  }

  async fetchRecent(opts: FetchOpts): Promise<WholesalePriceRecord[]> {
    if (!this.isEnabled()) return [];
    const sinceDays = opts.sinceDays ?? 30;
    const cutoff = new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000);
    let q: FirebaseFirestore.Query = adminDb()
      .collection("prices")
      .where("source", "==", "kmv")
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
