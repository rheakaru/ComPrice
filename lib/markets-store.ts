// Per-market metadata (lat/lng + cached Static Maps URL).
// Geocoding result is cached forever — mandis don't move. Static Maps URL refreshed every 90d.
import { adminDb } from "./firebase-admin";
import { geocodeMarket, staticMapUrl } from "./google-maps";
import { TTL } from "./cache";
import { MarketDoc } from "@/types/domain";

export async function getOrCreateMarket(
  marketId: string,
  state: string,
  district: string,
  market: string,
): Promise<MarketDoc> {
  const ref = adminDb().collection("markets").doc(marketId);
  const snap = await ref.get();
  const existing = snap.exists ? (snap.data() as MarketDoc | undefined) : undefined;

  let lat = existing?.lat ?? null;
  let lng = existing?.lng ?? null;
  let geocodedAt = existing?.geocoded_at ?? null;

  if (!geocodedAt) {
    try {
      const r = await geocodeMarket(market, district, state);
      if (r) {
        lat = r.lat;
        lng = r.lng;
      }
    } catch {
      // Geocoding is best-effort. Cache the failure-as-null so we don't retry on every request.
    }
    geocodedAt = Date.now();
  }

  let url = existing?.satellite_image_url ?? null;
  let urlAt = existing?.satellite_image_fetched_at ?? null;
  if (lat != null && lng != null) {
    const expired = !urlAt || Date.now() - urlAt > TTL.STATIC_MAP;
    if (!url || expired) {
      try {
        url = staticMapUrl(lat, lng, { zoom: 17, width: 600, height: 340 });
        urlAt = Date.now();
      } catch {}
    }
  }

  const doc: MarketDoc = {
    id: marketId,
    state,
    district,
    market_name: market,
    lat,
    lng,
    satellite_image_url: url,
    satellite_image_fetched_at: urlAt,
    geocoded_at: geocodedAt,
  };
  await ref.set(doc, { merge: true });
  return doc;
}
