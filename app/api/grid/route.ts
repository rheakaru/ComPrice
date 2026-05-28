import { NextRequest, NextResponse } from "next/server";
import { aggregateForGrid, fetchRecords } from "@/lib/sources/agmarknet";
import { readCache, readCacheStale, TTL, writeCache } from "@/lib/cache";
import { getOrCreateMarket } from "@/lib/markets-store";
import { adminDb } from "@/lib/firebase-admin";
import { GridCard, GridResponse, CommodityDoc } from "@/types/domain";

export const dynamic = "force-dynamic";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const commodityId = url.searchParams.get("commodity") ?? "";
  const state = url.searchParams.get("state") ?? "";
  if (!commodityId || !state) {
    return NextResponse.json({ error: "commodity and state are required" }, { status: 400 });
  }

  const cacheKey = `grid_${commodityId}_${state.replace(/\s+/g, "_")}`;
  const fresh = await readCache<{ cards: GridCard[] }>(cacheKey, TTL.GRID);
  if (fresh) {
    return NextResponse.json({
      cards: fresh.data.cards,
      generatedAt: fresh.generatedAt,
      fromCache: true,
      stale: false,
    } satisfies GridResponse);
  }

  // Resolve commodity name from Firestore
  let commodityName = "";
  try {
    const cSnap = await adminDb().collection("commodities").doc(commodityId).get();
    commodityName = (cSnap.data() as CommodityDoc | undefined)?.name ?? "";
  } catch {}
  if (!commodityName) {
    return NextResponse.json({ error: "Unknown commodity" }, { status: 404 });
  }

  try {
    const records = await fetchRecords({
      commodity: commodityName,
      state,
      limit: 1000,
    });
    // Filter to last 30 days
    const cutoff = Date.now() - THIRTY_DAYS_MS;
    const recent = records.filter((r) => {
      const t = new Date(r.arrivalDate + "T00:00:00").getTime();
      return Number.isFinite(t) && t >= cutoff;
    });
    const aggregated = aggregateForGrid(recent);

    // Enrich with satellite image — best-effort, don't fail the grid if maps fail
    const cards: GridCard[] = await Promise.all(
      aggregated.map(async (a) => {
        let satelliteImageUrl: string | null = null;
        try {
          const m = await getOrCreateMarket(a.marketId, a.state, a.district, a.market);
          satelliteImageUrl = m.satellite_image_url;
        } catch {}
        return {
          marketId: a.marketId,
          market: a.market,
          district: a.district,
          state: a.state,
          modalPrice: a.modalPrice,
          arrivalDate: a.arrivalDate,
          pctChange: a.pctChange,
          varieties: a.varieties,
          satelliteImageUrl,
        };
      }),
    );

    const generatedAt = Date.now();
    await writeCache(cacheKey, { cards });
    return NextResponse.json({
      cards,
      generatedAt,
      fromCache: false,
      stale: false,
    } satisfies GridResponse);
  } catch (err) {
    // Stale fallback — never show a blank page
    const stale = await readCacheStale<{ cards: GridCard[] }>(cacheKey);
    if (stale) {
      return NextResponse.json({
        cards: stale.data.cards,
        generatedAt: stale.generatedAt,
        fromCache: true,
        stale: true,
      } satisfies GridResponse);
    }
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
