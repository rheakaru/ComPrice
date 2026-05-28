// Seed /commodities with the top 30 commodities. Idempotent — run as many times as needed.
// Usage: npx tsx scripts/seed-commodities.ts
import { config } from "dotenv";
config({ path: ".env.local" });

import { TOP_30_COMMODITIES, commoditySlug } from "../lib/commodity-aliases";
import { adminDb } from "../lib/firebase-admin";

async function main() {
  const db = adminDb();
  const batch = db.batch();
  TOP_30_COMMODITIES.forEach((c, i) => {
    const id = commoditySlug(c.name);
    batch.set(db.collection("commodities").doc(id), {
      id,
      name: c.name,
      normalized_name: c.name.toLowerCase(),
      aliases: c.aliases,
      icon_emoji: c.emoji,
      rank: i + 1,
    });
  });
  await batch.commit();
  console.log(`Seeded ${TOP_30_COMMODITIES.length} commodities.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
