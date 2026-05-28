// CLI runner for the KMV scraper. Used to verify ingestion locally before wiring cron.
//
// Usage:
//   npx tsx scripts/ingest-kmv.ts                 # default: 3 days, top 5 commodities
//   npx tsx scripts/ingest-kmv.ts --days=7        # last 7 days
//   npx tsx scripts/ingest-kmv.ts --no-write      # parse only, don't touch Firestore
//   npx tsx scripts/ingest-kmv.ts --commodities=Tomato,Onion,Potato

import { config } from "dotenv";
config({ path: ".env.local" });

import { scrapeRecent } from "../lib/sources/kmv";
import { startIngestRun, writeRecords } from "../lib/sources/ingest";
import { loadKmvOverrides } from "../lib/sources/kmv-overrides";
import { TOP_30_COMMODITIES } from "../lib/commodity-aliases";

interface Args {
  days: number;
  noWrite: boolean;
  commodities: string[];
  showSample: number;
}

function parseArgs(): Args {
  const out: Args = {
    days: 3,
    noWrite: false,
    commodities: TOP_30_COMMODITIES.slice(0, 5).map((c) => c.name),
    showSample: 10,
  };
  for (const a of process.argv.slice(2)) {
    if (a === "--no-write") out.noWrite = true;
    else if (a.startsWith("--days=")) out.days = Number(a.split("=")[1]) || 3;
    else if (a.startsWith("--commodities=")) {
      const v = a.split("=")[1];
      out.commodities = v ? v.split(",").map((s) => s.trim()) : [];
    } else if (a.startsWith("--sample=")) out.showSample = Number(a.split("=")[1]) || 10;
    else if (a === "--all-commodities") out.commodities = [];
  }
  return out;
}

function pad(s: string, n: number): string {
  return s.length >= n ? s : s + " ".repeat(n - s.length);
}

async function main() {
  const args = parseArgs();
  console.log("KMV ingest options:", args);

  const startedAt = Date.now();
  const overrides = await loadKmvOverrides();
  console.log(`Loaded ${overrides.size} KMV APMC overrides from /kmv_apmc_overrides.`);
  const { records, summary } = await scrapeRecent(args.days, overrides);
  console.log(`\nScrape summary across ${summary.dates.length} day(s):`);
  for (const d of summary.dates) {
    const cnt = summary.recordsByDate[d];
    const err = summary.errorsByDate[d];
    console.log(`  ${d}  ${cnt} records${err ? `  ERROR: ${err}` : ""}`);
  }

  const filterSet = new Set(args.commodities.map((c) => c.toLowerCase()));
  const filtered = filterSet.size === 0
    ? records
    : records.filter((r) => filterSet.has(r.commodity.toLowerCase()));
  console.log(`\nTotal scraped: ${records.length}. After filter (${args.commodities.join(", ") || "all"}): ${filtered.length}.`);

  // Distinct commodities seen — useful to spot canonicalization gaps
  const commodityCounts = new Map<string, number>();
  for (const r of records) commodityCounts.set(r.commodity, (commodityCounts.get(r.commodity) ?? 0) + 1);
  const commodityList = Array.from(commodityCounts.entries()).sort((a, b) => b[1] - a[1]);
  console.log(`\nCommodities encountered (${commodityList.length}):`);
  for (const [c, n] of commodityList.slice(0, 20)) console.log(`  ${pad(c, 30)} ${n}`);
  if (commodityList.length > 20) console.log(`  … +${commodityList.length - 20} more`);

  // District resolution stats
  const unknownMarkets = new Set<string>();
  const knownMarkets = new Set<string>();
  for (const r of records) {
    if (r.district === "Unknown") unknownMarkets.add(r.market_name);
    else knownMarkets.add(r.market_name);
  }
  console.log(`\nMarket name resolution: ${knownMarkets.size} mapped, ${unknownMarkets.size} unmapped (need entries in kmv-apmc-mapping.ts).`);
  if (unknownMarkets.size > 0) {
    console.log("Unmapped markets:");
    Array.from(unknownMarkets).sort().slice(0, 30).forEach((m) => console.log(`    ${m}`));
    if (unknownMarkets.size > 30) console.log(`    … +${unknownMarkets.size - 30} more`);
  }

  // Sample records
  console.log(`\nSample (first ${Math.min(args.showSample, filtered.length)}) of filtered records:`);
  console.log(
    pad("DATE", 12) +
      pad("COMMODITY", 16) +
      pad("VARIETY", 22) +
      pad("MARKET", 20) +
      pad("DISTRICT", 18) +
      pad("MODAL", 8) +
      pad("MIN", 8) +
      pad("MAX", 8) +
      "ARRIVALS",
  );
  for (const r of filtered.slice(0, args.showSample)) {
    console.log(
      pad(r.arrival_date.toISOString().slice(0, 10), 12) +
        pad(r.commodity, 16) +
        pad((r.variety ?? "—").slice(0, 20), 22) +
        pad(r.market_name, 20) +
        pad(r.district, 18) +
        pad(String(r.modal_price), 8) +
        pad(String(r.min_price ?? "—"), 8) +
        pad(String(r.max_price ?? "—"), 8) +
        String(r.arrivals_quintals ?? "—"),
    );
  }

  if (args.noWrite) {
    console.log("\n--no-write: skipping Firestore writes.");
  } else {
    // Write ALL scraped records, not just the filter set — the filter is for display only.
    const run = await startIngestRun("kmv", { days: args.days });
    try {
      const written = await writeRecords(records);
      await run.finish({ status: "success", recordsIngested: written });
      console.log(`\nWrote ${written} records to /prices. Run id: ${run.id}`);
    } catch (err) {
      await run.finish({ status: "failed", recordsIngested: 0, errors: [(err as Error).message] });
      throw err;
    }
  }

  console.log(`\nDone in ${((Date.now() - startedAt) / 1000).toFixed(1)}s.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
