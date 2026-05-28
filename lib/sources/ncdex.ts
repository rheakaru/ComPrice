// NCDEX — exchange-polled prices. Implementation deferred to v2.

import { PriceSource, SourceType, WholesalePriceRecord } from "./types";

export class NCDEXSource implements PriceSource {
  readonly type: SourceType = "ncdex";
  readonly name = "NCDEX";

  isEnabled(): boolean {
    return false;
  }

  async fetchRecent(): Promise<WholesalePriceRecord[]> {
    return [];
  }
}
