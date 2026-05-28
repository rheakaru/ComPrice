// Raw shape returned by the data.gov.in resource
// 9ef84268-d588-465a-a308-a864a43d0070 (Agmarknet daily prices).
// All fields arrive as strings; numeric and date normalization happens in lib/agmarknet.ts.
export interface AgmarknetRawRecord {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  grade: string;
  arrival_date: string; // "DD/MM/YYYY"
  min_price: string; // ₹/quintal
  max_price: string;
  modal_price: string;
}

export interface AgmarknetApiResponse {
  status?: string;
  message?: string;
  total?: number;
  count?: number;
  limit?: string;
  offset?: string;
  records: AgmarknetRawRecord[];
}

// Normalized internal shape
export interface PriceRecord {
  state: string;
  district: string;
  market: string;
  marketId: string; // slug: state-district-market
  commodity: string;
  commodityId: string; // normalized slug
  variety: string;
  grade: string;
  arrivalDate: string; // ISO yyyy-mm-dd
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
}

export interface AgmarknetQuery {
  commodity?: string;
  state?: string;
  district?: string;
  market?: string;
  variety?: string;
  /** ISO yyyy-mm-dd; will be converted to DD/MM/YYYY for the API. */
  arrivalDate?: string;
  limit?: number;
  offset?: number;
}
