// eNAM (National Agriculture Market) — actual transaction data from 1,400+ integrated APMCs.
// Implementation lands in v1.5 step 3. Until then, isEnabled() returns false and fetchRecent
// returns []. The source must NEVER scrape from a request path; ingestion is cron-driven.

import { adminDb } from "../firebase-admin";
import { FetchOpts, PriceSource, SourceType, WholesalePriceRecord } from "./types";

export class ENAMSource implements PriceSource {
  readonly type: SourceType = "enam";
  readonly name = "eNAM";

  isEnabled(): boolean {
    return process.env.ENAM_SCRAPING_ENABLED === "true";
  }

  async fetchRecent(opts: FetchOpts): Promise<WholesalePriceRecord[]> {
    if (!this.isEnabled()) return [];
    const sinceDays = opts.sinceDays ?? 30;
    const cutoff = new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000);
    let q: FirebaseFirestore.Query = adminDb()
      .collection("prices")
      .where("source", "==", "enam")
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
