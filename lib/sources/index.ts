// Source registry. The grid + detail APIs ask getEnabledSources() for everyone, then merge
// records with confidence-based ranking (see SOURCE_RANK in ./types).

import { AgmarknetSource } from "./agmarknet";
import { ENAMSource } from "./enam";
import { KMVSource } from "./kmv";
import { NCDEXSource } from "./ncdex";
import { PriceSource } from "./types";

const ALL_SOURCES: PriceSource[] = [
  new AgmarknetSource(),
  new ENAMSource(),
  new KMVSource(),
  new NCDEXSource(),
];

export function allSources(): PriceSource[] {
  return ALL_SOURCES;
}

export function getEnabledSources(): PriceSource[] {
  return ALL_SOURCES.filter((s) => s.isEnabled());
}

export function getSourceByType(type: string): PriceSource | undefined {
  return ALL_SOURCES.find((s) => s.type === type);
}

export * from "./types";
