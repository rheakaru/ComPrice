// Runtime overrides for KMV APMC name resolution. Stored in Firestore at
// /kmv_apmc_overrides/{kmvNameKey} where kmvNameKey is the normalized UPPERCASE market name.
// Editable via /admin/kmv-mapping. Server-only writes.

import { adminDb } from "../firebase-admin";
import type { ApmcRef } from "./kmv-apmc-mapping";

export interface KmvOverrideDoc {
  kmv_key: string;
  market_name: string;
  district: string;
  updated_at: number;
  updated_by_email: string;
}

/** Loads all overrides into a Map keyed by normalized KMV name. */
export async function loadKmvOverrides(): Promise<Map<string, ApmcRef>> {
  const snap = await adminDb().collection("kmv_apmc_overrides").get();
  const out = new Map<string, ApmcRef>();
  snap.docs.forEach((d) => {
    const data = d.data() as KmvOverrideDoc;
    out.set(data.kmv_key, { marketName: data.market_name, district: data.district });
  });
  return out;
}

/** Save / replace one override. Returns the doc id (= the normalized key). */
export async function saveKmvOverride(
  kmvKey: string,
  marketName: string,
  district: string,
  updatedByEmail: string,
): Promise<string> {
  const id = kmvKey.trim().toUpperCase().replace(/\s+/g, " ");
  const doc: KmvOverrideDoc = {
    kmv_key: id,
    market_name: marketName.trim(),
    district: district.trim(),
    updated_at: Date.now(),
    updated_by_email: updatedByEmail,
  };
  await adminDb().collection("kmv_apmc_overrides").doc(id).set(doc);
  return id;
}
