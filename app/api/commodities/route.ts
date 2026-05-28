import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { TOP_30_COMMODITIES, commoditySlug } from "@/lib/commodity-aliases";
import { CommodityDoc } from "@/types/domain";

export const dynamic = "force-dynamic";

async function seedIfEmpty(): Promise<CommodityDoc[]> {
  const db = adminDb();
  const col = db.collection("commodities");
  const snap = await col.limit(1).get();
  if (!snap.empty) return [];
  const batch = db.batch();
  const seeded: CommodityDoc[] = TOP_30_COMMODITIES.map((c, i) => {
    const id = commoditySlug(c.name);
    const doc: CommodityDoc = {
      id,
      name: c.name,
      normalized_name: c.name.toLowerCase(),
      aliases: c.aliases,
      icon_emoji: c.emoji,
      rank: i + 1,
    };
    batch.set(col.doc(id), doc);
    return doc;
  });
  await batch.commit();
  return seeded;
}

export async function GET() {
  try {
    let commodities: CommodityDoc[] = [];
    const snap = await adminDb().collection("commodities").orderBy("rank").get();
    if (snap.empty) {
      commodities = await seedIfEmpty();
    } else {
      commodities = snap.docs.map((d) => d.data() as CommodityDoc);
    }
    return NextResponse.json({ commodities });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message, commodities: [] },
      { status: 500 },
    );
  }
}
