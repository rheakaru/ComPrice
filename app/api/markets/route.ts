// List markets we know about. Sourced from the /markets collection, which gets populated
// every time someone loads a Market Comp grid. New markets surface once they've appeared
// in any grid query.
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { MarketDoc, MarketSummary } from "@/types/domain";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const state = url.searchParams.get("state");

  let q: FirebaseFirestore.Query = adminDb().collection("markets");
  if (state) q = q.where("state", "==", state);

  const snap = await q.get();
  const markets: MarketSummary[] = snap.docs
    .map((d) => {
      const m = d.data() as MarketDoc;
      return {
        id: d.id,
        name: m.market_name,
        district: m.district,
        state: m.state,
        satelliteImageUrl: m.satellite_image_url,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return NextResponse.json({ markets });
}
