// Agmarknet returns commodity names with inconsistent casing/pluralisation
// and occasional Hindi spellings. Normalize at ingest so /commodities is clean.

export const COMMODITY_ALIASES: Record<string, string> = {
  tomato: "Tomato",
  tomatoes: "Tomato",
  tamatar: "Tomato",
  onion: "Onion",
  onions: "Onion",
  pyaaz: "Onion",
  potato: "Potato",
  potatoes: "Potato",
  aloo: "Potato",
  marigold: "Marigold",
  "marigold(calcutta)": "Marigold",
  "marigold (loose)": "Marigold",
  rose: "Rose",
  roses: "Rose",
  jasmine: "Jasmine",
  mogra: "Jasmine",
};

export function canonicalCommodityName(raw: string): string {
  const key = raw.trim().toLowerCase();
  return COMMODITY_ALIASES[key] ?? raw.trim();
}

export function commoditySlug(name: string): string {
  return canonicalCommodityName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function marketSlug(state: string, district: string, market: string): string {
  return [state, district, market]
    .map((s) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, ""),
    )
    .join("-");
}

// Top 30 commodities by national APMC trading volume — used to seed /commodities
// and to pin to the top of the commodity picker. Emojis are deliberate and brand-on.
export const TOP_30_COMMODITIES: { name: string; emoji: string; aliases: string[] }[] = [
  { name: "Onion", emoji: "🧅", aliases: ["Onions", "Pyaaz"] },
  { name: "Tomato", emoji: "🍅", aliases: ["Tomatoes", "Tamatar"] },
  { name: "Potato", emoji: "🥔", aliases: ["Potatoes", "Aloo"] },
  { name: "Paddy(Dhan)(Common)", emoji: "🌾", aliases: ["Paddy", "Dhan"] },
  { name: "Wheat", emoji: "🌾", aliases: ["Gehu"] },
  { name: "Maize", emoji: "🌽", aliases: ["Corn", "Makka"] },
  { name: "Soyabean", emoji: "🫘", aliases: ["Soybean"] },
  { name: "Cotton", emoji: "🧵", aliases: ["Kapas"] },
  { name: "Bengal Gram(Gram)(Whole)", emoji: "🫘", aliases: ["Chana"] },
  { name: "Green Chilli", emoji: "🌶️", aliases: ["Mirchi", "Hari Mirch"] },
  { name: "Cabbage", emoji: "🥬", aliases: ["Patta Gobi"] },
  { name: "Cauliflower", emoji: "🥦", aliases: ["Phool Gobi"] },
  { name: "Brinjal", emoji: "🍆", aliases: ["Eggplant", "Baingan"] },
  { name: "Lady Finger", emoji: "🌿", aliases: ["Okra", "Bhindi"] },
  { name: "Banana", emoji: "🍌", aliases: ["Kela"] },
  { name: "Mango", emoji: "🥭", aliases: ["Aam"] },
  { name: "Apple", emoji: "🍎", aliases: ["Seb"] },
  { name: "Coriander(Leaves)", emoji: "🌿", aliases: ["Dhania"] },
  { name: "Garlic", emoji: "🧄", aliases: ["Lehsun"] },
  { name: "Ginger(Green)", emoji: "🫚", aliases: ["Adrak"] },
  { name: "Carrot", emoji: "🥕", aliases: ["Gajar"] },
  { name: "Cucumbar(Kheera)", emoji: "🥒", aliases: ["Cucumber", "Kheera"] },
  { name: "Pumpkin", emoji: "🎃", aliases: ["Kaddu"] },
  { name: "Bottle Gourd", emoji: "🥒", aliases: ["Lauki"] },
  { name: "Bitter Gourd", emoji: "🥒", aliases: ["Karela"] },
  { name: "Marigold", emoji: "🌼", aliases: ["Genda"] },
  { name: "Rose", emoji: "🌹", aliases: ["Gulab"] },
  { name: "Jasmine", emoji: "🌸", aliases: ["Mogra", "Chameli"] },
  { name: "Groundnut", emoji: "🥜", aliases: ["Peanut", "Mungfali"] },
  { name: "Turmeric", emoji: "🌿", aliases: ["Haldi"] },
];
