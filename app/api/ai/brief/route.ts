// Standalone brief generation endpoint. The detail route already inlines a brief, but this
// route exists so that future clients (alerts, watchlist briefings, cross-market summaries)
// can request briefs ad-hoc. Architected for the /api/ai/* namespace.
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { fetchRecords } from "@/lib/sources/agmarknet";
import { generateBrief } from "@/lib/anthropic";
import { readCache, TTL, writeCache } from "@/lib/cache";
import { CommodityDoc, MarketDoc } from "@/types/domain";

export const dynamic = "force-dynamic";
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

export async function POST(req: NextRequest) {
  const body = (await req.json()) as { marketId?: string; commodityId?: string };
  const { marketId, commodityId } = body;
  if (!marketId || !commodityId) {
    return NextResponse.json({ error: "marketId and commodityId are required" }, { status: 400 });
  }

  const briefKey = `brief_${marketId}_${commodityId}`;
  const cached = await readCache<{ brief: string }>(briefKey, TTL.BRIEF);
  if (cached) return NextResponse.json({ brief: cached.data.brief, fromCache: true });

  const [cSnap, mSnap] = await Promise.all([
    adminDb().collection("commodities").doc(commodityId).get(),
    adminDb().collection("markets").doc(marketId).get(),
  ]);
  const commodity = cSnap.data() as CommodityDoc | undefined;
  const market = mSnap.data() as MarketDoc | undefined;
  if (!commodity || !market) {
    return NextResponse.json({ error: "Market or commodity not found" }, { status: 404 });
  }

  const records = await fetchRecords({
    commodity: commodity.name,
    state: market.state,
    district: market.district,
    market: market.market_name,
    limit: 500,
  });
  const cutoff = Date.now() - NINETY_DAYS_MS;
  const history = records
    .filter((r) => new Date(r.arrivalDate + "T00:00:00").getTime() >= cutoff)
    .map((r) => ({ date: r.arrivalDate, modalPrice: r.modalPrice }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  if (history.length === 0) {
    return NextResponse.json({ brief: "Not enough recent data to generate a brief." });
  }

  const brief = await generateBrief({
    commodity: commodity.name,
    market: market.market_name,
    district: market.district,
    state: market.state,
    history,
  });
  await writeCache(briefKey, { brief });
  return NextResponse.json({ brief, fromCache: false });
}
