/**
 * The house of invented brands on the shelves. Every name follows the local
 * "Cap ___" ("___ Brand") convention and is made up for this game: no real
 * trademark is used. Each brand has a motif drawn on its packs
 * (src/three/packLabels.ts).
 */
export type BrandId =
  | "tapir"
  | "beca"
  | "kelip"
  | "kantan"
  | "lesung"
  | "sampan"
  | "wau"
  | "tampi"
  | "kuali"
  | "saji"
  | "sarang"
  | "buih"
  | "embun";

export const BRANDS: Record<BrandId, { name: string; makes: string }> = {
  tapir: { name: "Cap Tapir", makes: "malt drink, milk and dairy" },
  beca: { name: "Cap Beca", makes: "kopitiam coffee and tea sachets" },
  kelip: { name: "Cap Kelip-Kelip", makes: "bottled water and isotonic drinks" },
  kantan: { name: "Cap Bunga Kantan", makes: "syrup and kaya" },
  lesung: { name: "Cap Lesung", makes: "sauces, sambal and belacan" },
  sampan: { name: "Cap Sampan", makes: "tinned and dried fish, keropok" },
  wau: { name: "Cap Wau", makes: "noodles" },
  tampi: { name: "Cap Tampi", makes: "rice, flour, sugar and salt" },
  kuali: { name: "Cap Kuali", makes: "cooking oil" },
  saji: { name: "Cap Tudung Saji", makes: "bread, kuih and ready food" },
  sarang: { name: "Cap Sarang", makes: "eggs" },
  buih: { name: "Cap Buih", makes: "soap and detergent" },
  embun: { name: "Cap Embun", makes: "tissue and toothpaste" },
};
