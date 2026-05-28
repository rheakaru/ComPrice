// Per-market basket: list every commodity recently traded in this market,
// aggregated to one row per commodity (latest modal price + % change vs prior record).
import { NextRequest, NextResponse } from "next/server";
import { fetchRecords } from "@/lib/sources/agmarknet";
import { readCache, readCacheStale, TTL, writeCache } from "@/lib/cache";
import { adminDb } from "@/lib/firebase-admin";
import { BasketResponse, BasketRow, CommodityDoc, MarketDoc } from "@/types/domain";

export const dynamic = "force-dynamic";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const marketId = url.searchParams.get("marketId") ?? "";
  if (!marketId) {
    return NextResponse.json({ error: "marketId is required" }, { status: 400 });
  }

  const cacheKey = `basket_${marketId}`;
  const fresh = await readCache<BasketResponse>(cacheKey, TTL.GRID);
  if (fresh) {
    return NextResponse.json({ ...fresh.data, fromCache: true, stale: false });
  }

  const marketSnap = await adminDb().collection("markets").doc(marketId).get();
  const market = marketSnap.data() as MarketDoc | undefined;
  if (!market) {
    return NextResponse.json({ error: "Unknown market" }, { status: 404 });
  }

  // Pull commodity metadata in parallel for emoji + display name
  const commoditiesSnap = await adminDb().collection("commodities").get();
  const byId = new Map<string, CommodityDoc>();
  commoditiesSnap.docs.forEach((d) => {
    const c = d.data() as CommodityDoc;
    byId.set(c.id, c);
  });

  try {
    const records = await fetchRecords({
      state: market.state,
      district: market.district,
      market: market.market_name,
      limit: 1000,
    });
    const cutoff = Date.now() - THIRTY_DAYS_MS;
    const recent = records.filter((r) => {
      const t = new Date(r.arrivalDate + "T00:00:00").getTime();
      return Number.isFinite(t) && t >= cutoff;
    });

    // Group by commodityId
    const groups = new Map<string, typeof recent>();
    for (const r of recent) {
      const arr = groups.get(r.commodityId) ?? [];
      arr.push(r);
      groups.set(r.commodityId, arr);
    }

    const rows: BasketRow[] = [];
    for (const [commodityId, list] of groups) {
      list.sort((a, b) => (a.arrivalDate < b.arrivalDate ? 1 : -1));
      const latestDate = list[0].arrivalDate;
      const latestSameDay = list.filter((r) => r.arrivalDate === latestDate);
      const modal = Math.round(
        latestSameDay.reduce((sum, r) => sum + r.modalPrice, 0) / latestSameDay.length,
      );
      const previous = list.find((r) => r.arrivalDate < latestDate);
      const pctChange =
        previous && previous.modalPrice > 0
          ? ((modal - previous.modalPrice) / previous.modalPrice) * 100
          : null;

      const meta = byId.get(commodityId);
      rows.push({
        commodityId,
        commodityName: meta?.name ?? list[0].commodity,
        emoji: meta?.icon_emoji ?? "📦",
        modalPrice: modal,
        arrivalDate: latestDate,
        pctChange,
        varieties: Array.from(new Set(list.map((r) => r.variety).filter(Boolean))),
      });
    }

    rows.sort((a, b) => {
      if (a.arrivalDate !== b.arrivalDate) return a.arrivalDate < b.arrivalDate ? 1 : -1;
      return b.modalPrice - a.modalPrice;
    });

    const payload: BasketResponse = {
      market: {
        id: marketId,
        name: market.market_name,
        district: market.district,
        state: market.state,
        satelliteImageUrl: market.satellite_image_url,
      },
      rows,
      generatedAt: Date.now(),
      fromCache: false,
      stale: false,
    };
    await writeCache(cacheKey, payload);
    return NextResponse.json(payload);
  } catch (err) {
    const stale = await readCacheStale<BasketResponse>(cacheKey);
    if (stale) {
      return NextResponse.json({ ...stale.data, fromCache: true, stale: true });
    }
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
