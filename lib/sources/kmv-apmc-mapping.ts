// Karnataka APMC name canonicalization.
//
// KMV reports markets as UPPERCASE English short names (e.g. "TALIKOTE", "BIDAR"). Agmarknet
// uses mixed case with prefixes ("Bidar APMC"). To merge sources later, we normalize on a
// canonical (district, marketName) pair. The marketId we write to Firestore is
// slugify(state-district-marketName) — same convention the rest of the app uses.
//
// This mapping is intentionally incomplete in v1.5. The top ~30 are populated from KSAMB's
// public list and our existing /markets data. Unknown KMV markets get district="Unknown" and
// will be reconciled when someone (you) verifies the mapping. Untilthen they still ingest
// — they just won't merge with their Agmarknet twin.
//
// Source: https://krishimaratavahini.kar.nic.in/, Karnataka State Agricultural Marketing
// Board (KSAMB), and the eyeballed sample we pulled on 2026-04-25.

export interface ApmcRef {
  /** Display-cased market name we want stored. */
  marketName: string;
  district: string;
}

const M = (marketName: string, district: string): ApmcRef => ({ marketName, district });

// Keys are KMV's UPPERCASE label, trimmed. Spelling variations also map here.
export const KMV_APMC_MAP: Record<string, ApmcRef> = {
  // ── Bagalkot district
  TALIKOTE: M("Talikote", "Bagalkot"),
  BAGALKOT: M("Bagalkot", "Bagalkot"),
  JAMKHANDI: M("Jamkhandi", "Bagalkot"),

  // ── Bangalore Urban / Rural
  BANGALORE: M("Bangalore", "Bangalore"),
  YESHWANTPUR: M("Yeshwantpur", "Bangalore"),
  BINNYMILL: M("Binny Mill", "Bangalore"),
  KR_PURAM: M("KR Puram", "Bangalore"),
  RAMANAGARA: M("Ramanagara", "Ramanagara"),
  CHANNAPATNA: M("Channapatna", "Ramanagara"),
  KANAKAPURA: M("Kanakapura", "Ramanagara"),
  DODDABALAPURA: M("Doddaballapura", "Bangalore Rural"),
  "DODDABALLA PUR": M("Doddaballapura", "Bangalore Rural"),

  // ── Belagavi
  BELAGAVI: M("Belagavi", "Belagavi"),
  BELGAUM: M("Belagavi", "Belagavi"),
  CHIKODI: M("Chikodi", "Belagavi"),
  GOKAK: M("Gokak", "Belagavi"),
  RAMDURGA: M("Ramdurga", "Belagavi"),
  KHANAPUR: M("Khanapur", "Belagavi"),

  // ── Bellary / Vijayanagara
  HOSAPETE: M("Hosapete", "Vijayanagara"),
  HARAPANAHALLI: M("Harapanahalli", "Vijayanagara"),
  KOTTUR: M("Kottur", "Vijayanagara"),
  HOSPET: M("Hosapete", "Vijayanagara"),
  BELLARY: M("Bellary", "Bellary"),

  // ── Bidar
  BIDAR: M("Bidar", "Bidar"),
  HUMNABAD: M("Humnabad", "Bidar"),
  BHALKI: M("Bhalki", "Bidar"),

  // ── Chamarajanagar
  "C.R.NAGAR": M("Chamarajanagar", "Chamarajanagar"),
  CHAMARAJANAGAR: M("Chamarajanagar", "Chamarajanagar"),
  HANUR: M("Hanur", "Chamarajanagar"),
  KOLLEGAL: M("Kollegala", "Chamarajanagar"),

  // ── Chikkaballapur / Kolar
  CHIKKABALLAPUR: M("Chikkaballapur", "Chikkaballapur"),
  CHINTAMANI: M("Chintamani", "Chikkaballapur"),
  KOLAR: M("Kolar", "Kolar"),
  BANGARPET: M("Bangarpet", "Kolar"),
  MULBAGAL: M("Mulbagal", "Kolar"),

  // ── Davangere
  DAVANGERE: M("Davangere", "Davangere"),
  HARIHAR: M("Harihar", "Davangere"),
  CHANNAGIRI: M("Channagiri", "Davangere"),

  // ── Dharwad
  DHARWAD: M("Dharwad", "Dharwad"),
  HUBLI: M("Hubli", "Dharwad"),
  HUBBALLI: M("Hubli", "Dharwad"),
  KALGHATGI: M("Kalghatgi", "Dharwad"),
  ANNIGERI: M("Annigeri", "Dharwad"),

  // ── Gadag / Haveri
  GADAG: M("Gadag", "Gadag"),
  RON: M("Ron", "Gadag"),
  LAXMESHWAR: M("Laxmeshwar", "Gadag"),
  HAVERI: M("Haveri", "Haveri"),
  HIREKERUR: M("Hirekerur", "Haveri"),
  HANGAL: M("Hangal", "Haveri"),
  RANEBENNUR: M("Ranebennur", "Haveri"),

  // ── Kalaburagi / Yadgir
  KALABURAGI: M("Kalaburagi", "Kalaburagi"),
  GULBARGA: M("Kalaburagi", "Kalaburagi"),
  JEVARGI: M("Jevargi", "Kalaburagi"),
  AFZALPUR: M("Afzalpur", "Kalaburagi"),
  YADGIR: M("Yadgir", "Yadgir"),
  SHAHAPUR: M("Shahapur", "Yadgir"),

  // ── Mysuru / Mandya / Hassan
  MYSURU: M("Mysuru", "Mysuru"),
  MYSORE: M("Mysuru", "Mysuru"),
  BANDIPALYA: M("Bandipalya", "Mysuru"),
  "MYSORE (BANDIPALYA)": M("Bandipalya", "Mysuru"),
  MANDYA: M("Mandya", "Mandya"),
  MADDUR: M("Maddur", "Mandya"),
  HASSAN: M("Hassan", "Hassan"),
  ARSIKERE: M("Arsikere", "Hassan"),
  HOLENARASIPURA: M("Holenarasipura", "Hassan"),

  // ── Raichur / Koppal
  RAICHUR: M("Raichur", "Raichur"),
  SINDHANUR: M("Sindhanur", "Raichur"),
  MANVI: M("Manvi", "Raichur"),
  KOPPAL: M("Koppal", "Koppal"),
  GANGAVATHI: M("Gangavati", "Koppal"),

  // ── Tumakuru / Chitradurga
  TUMAKURU: M("Tumakuru", "Tumakuru"),
  TUMKUR: M("Tumakuru", "Tumakuru"),
  TIPTUR: M("Tiptur", "Tumakuru"),
  SIRA: M("Sira", "Tumakuru"),
  CHITRADURGA: M("Chitradurga", "Chitradurga"),
  HIRIYUR: M("Hiriyur", "Chitradurga"),

  // ── Shivamogga / Chikkamagaluru / Udupi / Dakshina Kannada
  SHIVAMOGGA: M("Shivamogga", "Shivamogga"),
  SHIMOGA: M("Shivamogga", "Shivamogga"),
  SAGAR: M("Sagar", "Shivamogga"),
  CHIKKAMAGALURU: M("Chikkamagaluru", "Chikkamagaluru"),
  CHIKMAGALUR: M("Chikkamagaluru", "Chikkamagaluru"),
  UDUPI: M("Udupi", "Udupi"),
  MANGALURU: M("Mangaluru", "Dakshina Kannada"),
  MANGALORE: M("Mangaluru", "Dakshina Kannada"),

  // ── Vijayapura / Bagalkot
  VIJAYAPURA: M("Vijayapura", "Vijayapura"),
  BIJAPUR: M("Vijayapura", "Vijayapura"),
};

const STATE = "Karnataka";

export function normalizeKmvKey(rawName: string): string {
  return rawName.trim().toUpperCase().replace(/\s+/g, " ");
}

/**
 * Resolve a KMV-supplied market name to a canonical (marketName, district, state). Looks
 * first at runtime overrides (Firestore, see lib/sources/kmv-overrides.ts), then the static
 * KMV_APMC_MAP, then falls back to district="Unknown" with title-cased name.
 *
 * Pass an empty Map (or omit) when overrides aren't available (e.g. unit tests).
 */
export function resolveKMVMarket(
  rawName: string,
  overrides: Map<string, ApmcRef> = new Map(),
): { marketName: string; district: string; state: string } {
  const key = normalizeKmvKey(rawName);
  const ref =
    overrides.get(key) ??
    KMV_APMC_MAP[key] ??
    KMV_APMC_MAP[key.replace(/\s+/g, "_")] ??
    KMV_APMC_MAP[key.replace(/[._]/g, "")] ??
    null;
  if (ref) return { ...ref, state: STATE };
  const titled = rawName
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w.length ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
  return { marketName: titled, district: "Unknown", state: STATE };
}
