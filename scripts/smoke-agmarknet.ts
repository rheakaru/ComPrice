// Smoke test: hits the live data.gov.in resource with commodity=Tomato, state=Karnataka
// and prints 5 normalized records. Run with: npx tsx scripts/smoke-agmarknet.ts
import { config } from "dotenv";
config({ path: ".env.local" });
import { aggregateForGrid, fetchRecords } from "../lib/sources/agmarknet";

async function main() {
  const records = await fetchRecords({
    commodity: "Tomato",
    state: "Karnataka",
    limit: 200,
  });
  console.log(`Fetched ${records.length} normalized Tomato/Karnataka records.\n`);
  console.log("--- First 5 raw normalized records ---");
  for (const r of records.slice(0, 5)) {
    console.log({
      market: `${r.market}, ${r.district}`,
      variety: r.variety,
      arrivalDate: r.arrivalDate,
      modal: r.modalPrice,
      min: r.minPrice,
      max: r.maxPrice,
    });
  }

  const grid = aggregateForGrid(records);
  console.log(`\n--- Aggregated to ${grid.length} unique markets ---`);
  for (const g of grid.slice(0, 5)) {
    console.log({
      market: `${g.market}, ${g.district}`,
      modalPrice: g.modalPrice,
      arrivalDate: g.arrivalDate,
      pctChange: g.pctChange == null ? null : Number(g.pctChange.toFixed(2)),
      varieties: g.varieties,
    });
  }
}

main().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});
