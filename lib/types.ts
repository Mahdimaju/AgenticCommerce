export type Marketplace = "shopee" | "tokopedia" | "tiktok" | "blibli";

export type ProductCategory =
  | "moisturizer"
  | "sunscreen"
  | "laptop"
  | "tws"
  | "powerbank";

export type WinnerBadge =
  | "Paling Sesuai"
  | "Paling Hemat"
  | "Alternatif Terbaik";

export interface ReviewSummary {
  rating: number;
  reviewCount: number;
  pros: string[];
  cons: string[];
  commonComplaints: string[];
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  price: number;
  unitSize: string;
  unitAmount: number;
  unitLabel: string;
  imageUrl: string | null;
  marketplace: Marketplace;
  isOfficialStore: boolean;
  affiliateUrl: string;
  specs: Record<string, string>;
  tags: string[];
  reviewSummary: ReviewSummary;
}

export interface ParsedCriteria {
  category: ProductCategory | null;
  maxPrice: number | null;
  minPrice: number | null;
  marketplace: Marketplace | null;
  officialOnly: boolean;
  preferLargerSize: boolean;
  mustHave: string[];
  exclude: string[];
  semanticQuery: string;
}

export interface WinnerProduct {
  badge: WinnerBadge;
  product: Product;
  pricePerUnitText: string;
  matchLabel: string;
  reason: string;
  highlights: [string, string];
  watchOut: string;
}

export interface ComparisonRow {
  parameter: string;
  values: string[];
}

export interface ComparisonResult {
  sessionId: string;
  mode: "natural_search" | "link_compare";
  query: string;
  criteria: ParsedCriteria;
  summary: string;
  winners: WinnerProduct[];
  comparisonRows: ComparisonRow[];
  thingsToWatch: string[];
  sourceMode: "live" | "sample_fallback";
  cached: boolean;
  durationMs: number;
  createdAt: string;
}

export interface SearchHistoryItem {
  sessionId: string;
  mode: "natural_search" | "link_compare";
  query: string;
  createdAt: string;
  winnerNames: string[];
  result: ComparisonResult;
}
