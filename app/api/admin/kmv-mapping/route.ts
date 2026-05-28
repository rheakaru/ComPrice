// Admin API for the KMV APMC mapping editor.
//
// GET  → returns all known overrides + the list of unmapped markets seen in /prices
//         (source=kmv, district=Unknown). The page uses this to show what needs attention.
// POST → saves one override and retags any existing /prices records that match the kmv name
//         so already-ingested data immediately reflects the new mapping.

import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { requireAdmin } from "@/lib/admin-auth";
import { KMV_APMC_MAP, normalizeKmvKey } from "@/lib/sources/kmv-apmc-mapping";
import { KmvOverrideDoc, saveKmvOverride } from "@/lib/sources/kmv-overrides";
import { marketSlug } from "@/lib/commodity-aliases";

export const dynamic = "force-dynamic";

interface UnmappedMarket {
  /** The raw KMV key as stored on the price doc (Title Cased fallback). */
  observed_name: string;
  /** Normalized key we'd save the override under. */
  kmv_key: string;
  /** How many price records we have with district=Unknown for this market. */
  records: number;
  /** Most recent arrival_date in those records (ISO date). */
  latest_date: string | null;
}

interface KnownMapping {
  kmv_key: string;
  market_name: string;
  district: string;
  source: "static" | "override";
  updated_at?: number;
  updated_by_email?: string;
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  // Pull all overrides
  const overridesSnap = await adminDb().collection("kmv_apmc_overrides").get();
  const overrideKeys = new Set<string>();
  const known: KnownMapping[] = [];
  overridesSnap.docs.forEach((d) => {
    const o = d.data() as KmvOverrideDoc;
    overrideKeys.add(o.kmv_key);
    known.push({
      kmv_key: o.kmv_key,
      market_name: o.market_name,
      district: o.district,
      source: "override",
      updated_at: o.updated_at,
      updated_by_email: o.updated_by_email,
    });
  });
  // Static map entries that haven't been overridden
  for (const [key, ref] of Object.entries(KMV_APMC_MAP)) {
    if (!overrideKeys.has(key)) {
      known.push({ kmv_key: key, market_name: ref.marketName, district: ref.district, source: "static" });
    }
  }
  known.sort((a, b) => a.market_name.localeCompare(b.market_name));

  // Unmapped: prices where source=kmv AND district=Unknown — group by market_name
  const unmappedSnap = await adminDb()
    .collection("prices")
    .where("source", "==", "kmv")
    .where("district", "==", "Unknown")
    .get();
  const byMarket = new Map<string, UnmappedMarket>();
  unmappedSnap.docs.forEach((d) => {
    const data = d.data() as { market_name: string; arrival_date: FirebaseFirestore.Timestamp };
    const observed = data.market_name;
    const key = normalizeKmvKey(observed);
    const arrivalIso = data.arrival_date.toDate().toISOString().slice(0, 10);
    const existing = byMarket.get(key);
    if (existing) {
      existing.records += 1;
      if (!existing.latest_date || arrivalIso > existing.latest_date) existing.latest_date = arrivalIso;
    } else {
      byMarket.set(key, {
        observed_name: observed,
        kmv_key: key,
        records: 1,
        latest_date: arrivalIso,
      });
    }
  });
  const unmapped = Array.from(byMarket.values()).sort((a, b) => b.records - a.records);

  return NextResponse.json({ known, unmapped });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const raw = (await req.json()) as { kmvKey?: string; marketName?: string; district?: string };
  if (!raw.kmvKey || !raw.marketName || !raw.district) {
    return NextResponse.json({ error: "kmvKey, marketName, and district are required" }, { status: 400 });
  }
  const body = { kmvKey: raw.kmvKey, marketName: raw.marketName, district: raw.district };

  const id = await saveKmvOverride(body.kmvKey, body.marketName, body.district, auth.email);

  // Retag existing /prices records that match this KMV name. The pre-override fallback
  // produced a title-cased market_name, so match against both that and the new display name.
  const newMarketId = marketSlug("Karnataka", body.district, body.marketName);
  const titled = id
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w.length ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
  const variantNames = Array.from(new Set([body.marketName.trim(), titled]));

  const snaps = await Promise.all(
    variantNames.map((name) =>
      adminDb().collection("prices").where("source", "==", "kmv").where("market_name", "==", name).get(),
    ),
  );
  const seen = new Set<string>();
  let updated = 0;
  for (const snap of snaps) {
    const batch = adminDb().batch();
    let count = 0;
    snap.docs.forEach((d) => {
      if (seen.has(d.id)) return;
      seen.add(d.id);
      batch.update(d.ref, {
        market_id: newMarketId,
        market_name: body.marketName.trim(),
        district: body.district.trim(),
      });
      count++;
    });
    if (count > 0) await batch.commit();
    updated += count;
  }

  return NextResponse.json({ id, retaggedRecords: updated });
}
