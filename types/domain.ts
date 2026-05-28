export interface CommodityDoc {
  id: string;
  name: string;
  normalized_name: string;
  aliases: string[];
  icon_emoji: string;
  rank?: number;
}

export interface MarketDoc {
  id: string;
  state: string;
  district: string;
  market_name: string;
  lat: number | null;
  lng: number | null;
  satellite_image_url: string | null;
  satellite_image_fetched_at: number | null;
  geocoded_at: number | null;
}

export interface UserDoc {
  email: string;
  display_name: string | null;
  default_commodity: string | null;
  default_state: string | null;
  watchlist: string[];
}

export interface GridCard {
  marketId: string;
  market: string;
  district: string;
  state: string;
  modalPrice: number;
  arrivalDate: string;
  pctChange: number | null;
  varieties: string[];
  satelliteImageUrl: string | null;
}

export interface GridResponse {
  cards: GridCard[];
  generatedAt: number;
  fromCache: boolean;
  stale: boolean; // true when we're returning a cached payload because the live API failed
}

export interface PriceHistoryPoint {
  date: string;
  modalPrice: number;
  variety: string;
}

export interface MarketSummary {
  id: string;
  name: string;
  district: string;
  state: string;
  satelliteImageUrl: string | null;
}

export interface BasketRow {
  commodityId: string;
  commodityName: string;
  emoji: string;
  modalPrice: number;
  arrivalDate: string;
  pctChange: number | null;
  varieties: string[];
}

export interface BasketResponse {
  market: MarketSummary;
  rows: BasketRow[];
  generatedAt: number;
  fromCache: boolean;
  stale: boolean;
}

export interface DetailResponse {
  market: { id: string; name: string; district: string; state: string };
  commodity: { id: string; name: string };
  satelliteImageUrl: string | null;
  history: PriceHistoryPoint[];
  brief: string | null;
}
