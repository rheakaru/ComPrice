// Geocoding + Static Maps URL builder.
// Critical: each unique market must be geocoded exactly once, ever — results are cached
// forever in /markets/{marketId}. Static Maps URLs are cached for 90 days.

const GEOCODE_BASE = "https://maps.googleapis.com/maps/api/geocode/json";
const STATIC_BASE = "https://maps.googleapis.com/maps/api/staticmap";

function key(): string {
  const k = process.env.GOOGLE_MAPS_API_KEY;
  if (!k) throw new Error("GOOGLE_MAPS_API_KEY is not set");
  return k;
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  formattedAddress: string;
}

export async function geocodeMarket(
  market: string,
  district: string,
  state: string,
): Promise<GeocodeResult | null> {
  const query = `${market} APMC, ${district}, ${state}, India`;
  const url = `${GEOCODE_BASE}?address=${encodeURIComponent(query)}&key=${key()}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const json = (await res.json()) as {
    status: string;
    results: { geometry: { location: { lat: number; lng: number } }; formatted_address: string }[];
  };
  if (json.status !== "OK" || !json.results?.length) return null;
  const r = json.results[0];
  return {
    lat: r.geometry.location.lat,
    lng: r.geometry.location.lng,
    formattedAddress: r.formatted_address,
  };
}

export interface StaticMapOptions {
  zoom?: number;
  width?: number;
  height?: number;
  scale?: 1 | 2;
}

export function staticMapUrl(
  lat: number,
  lng: number,
  opts: StaticMapOptions = {},
): string {
  const params = new URLSearchParams({
    center: `${lat},${lng}`,
    zoom: String(opts.zoom ?? 17),
    size: `${opts.width ?? 600}x${opts.height ?? 340}`,
    scale: String(opts.scale ?? 2),
    maptype: "satellite",
    key: key(),
  });
  return `${STATIC_BASE}?${params.toString()}`;
}
