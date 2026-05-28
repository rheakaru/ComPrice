import { NextRequest, NextResponse } from "next/server";
import { fetchRecords } from "@/lib/sources/agmarknet";
import { readCache, TTL, writeCache } from "@/lib/cache";
import { adminDb } from "@/lib/firebase-admin";
import { getOrCreateMarket } from "@/lib/markets-store";
import { CommodityDoc, DetailResponse, MarketDoc, PriceHistoryPoint } from "@/types/domain";

export const dynamic = "force-dynamic";

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

export async function GET(
  _req: NextRequest,
  { params }: { params: { marketId: string; commodityId: string } },
) {
  const { marketId, commodityId } = params;
  const cacheKey = `detail_${marketId}_${commodityId}`;
  const fresh = await readCache<DetailResponse>(cacheKey, TTL.DETAIL);
  if (fresh) return NextResponse.json(fresh.data);

  // Look up commodity + market metadata
  const [cSnap, mSnap] = await Promise.all([
    adminDb().collection("commodities").doc(commodityId).get(),
    adminDb().collection("markets").doc(marketId).get(),
  ]);
  const commodity = cSnap.data() as CommodityDoc | undefined;
  const market = mSnap.data() as MarketDoc | undefined;
  if (!commodity || !market) {
    return NextResponse.json({ error: "Market or commodity not found" }, { status: 404 });
  }

  // Fetch recent records — Agmarknet doesn't easily filter by date range, so pull a generous
  // window and filter client-side.
  const records = await fetchRecords({
    commodity: commodity.name,
    state: market.state,
    district: market.district,
    market: market.market_name,
    limit: 1000,
  });
  const cutoff = Date.now() - NINETY_DAYS_MS;
  const history: PriceHistoryPoint[] = records
    .filter((r) => {
      const t = new Date(r.arrivalDate + "T00:00:00").getTime();
      return Number.isFinite(t) && t >= cutoff;
    })
    .map((r) => ({ date: r.arrivalDate, modalPrice: r.modalPrice, variety: r.variety }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  // Refresh the satellite cache lazily
  let satelliteImageUrl = market.satellite_image_url;
  try {
    const m = await getOrCreateMarket(marketId, market.state, market.district, market.market_name);
    satelliteImageUrl = m.satellite_image_url;
  } catch {}

  // Brief is fetched lazily by the client via /api/ai/brief — keep this response fast.
  // If a cached brief exists we include it inline so the user sees something immediately
  // on a warm path; otherwise null and the client will request one.
  let brief: string | null = null;
  if (history.length > 0) {
    const cachedBrief = await readCache<{ brief: string }>(
      `brief_${marketId}_${commodityId}`,
      TTL.BRIEF,
    );
    if (cachedBrief) brief = cachedBrief.data.brief;
  }

  const payload: DetailResponse = {
    market: {
      id: marketId,
      name: market.market_name,
      district: market.district,
      state: market.state,
    },
    commodity: { id: commodityId, name: commodity.name },
    satelliteImageUrl,
    history,
    brief,
  };
  await writeCache(cacheKey, payload);
  return NextResponse.json(payload);
}
