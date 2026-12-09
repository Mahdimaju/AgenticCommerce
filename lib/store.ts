import { SAMPLE_CATALOG } from "./catalog.ts";
import type { ComparisonResult, Marketplace, Product } from "./types.ts";

interface AffiliateClickRecord {
  id: string;
  sessionId: string | null;
  productId: string;
  marketplace: Marketplace;
  userAgent: string | null;
  clickedAt: string;
}

// shortcut: in-memory persistence is used when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not configured.
const customProducts: Product[] = [];
const sessionRecords = new Map<string, ComparisonResult>();
const clickRecords: AffiliateClickRecord[] = [];

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export function getLocalProducts(): Product[] {
  return [...customProducts, ...SAMPLE_CATALOG];
}

export function findProductById(productId: string): Product | undefined {
  return getLocalProducts().find((item) => item.id === productId);
}

export async function insertProduct(
  product: Product,
  embedding: number[] | null
): Promise<{ persistedTo: "supabase" | "memory" }> {
  const supabase = getSupabaseConfig();
  if (supabase) {
    const res = await fetch(`${supabase.url}/rest/v1/products`, {
      method: "POST",
      headers: {
        apikey: supabase.key,
        Authorization: `Bearer ${supabase.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        name: product.name,
        brand: product.brand,
        category: product.category,
        price: product.price,
        unit_size: product.unitSize,
        image_url: product.imageUrl,
        marketplace: product.marketplace,
        affiliate_url: product.affiliateUrl,
        specs: product.specs,
        review_summary: {
          rating: product.reviewSummary.rating,
          pros: product.reviewSummary.pros,
          cons: product.reviewSummary.cons,
          common_complaints: product.reviewSummary.commonComplaints,
        },
        embedding,
      }),
      signal: AbortSignal.timeout(4000),
    });

    if (res.ok) {
      return { persistedTo: "supabase" };
    }
  }

  customProducts.unshift(product);
  return { persistedTo: "memory" };
}

export async function saveSearchSession(result: ComparisonResult): Promise<void> {
  sessionRecords.set(result.sessionId, result);

  const supabase = getSupabaseConfig();
  if (!supabase) return;

  try {
    await fetch(`${supabase.url}/rest/v1/search_sessions`, {
      method: "POST",
      headers: {
        apikey: supabase.key,
        Authorization: `Bearer ${supabase.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        id: result.sessionId,
        mode: result.mode,
        raw_query: result.query,
        parsed_criteria: result.criteria,
        ai_response: {
          summary: result.summary,
          winner_ids: result.winners.map((w) => w.product.id),
          things_to_watch: result.thingsToWatch,
        },
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Non-blocking analytics failure should never break search results
  }
}

export async function recordAffiliateClick(params: {
  sessionId: string | null;
  productId: string;
  marketplace: Marketplace;
  userAgent: string | null;
}): Promise<void> {
  const record: AffiliateClickRecord = {
    id: crypto.randomUUID(),
    sessionId: params.sessionId,
    productId: params.productId,
    marketplace: params.marketplace,
    userAgent: params.userAgent,
    clickedAt: new Date().toISOString(),
  };

  clickRecords.push(record);

  const supabase = getSupabaseConfig();
  if (!supabase) return;

  try {
    await fetch(`${supabase.url}/rest/v1/affiliate_clicks`, {
      method: "POST",
      headers: {
        apikey: supabase.key,
        Authorization: `Bearer ${supabase.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        session_id: params.sessionId,
        product_id: params.productId,
        marketplace: params.marketplace,
        user_agent: params.userAgent,
      }),
      signal: AbortSignal.timeout(2500),
    });
  } catch {
    // Non-blocking click log failure should never prevent redirect
  }
}

export function getClickCountForTest(productId: string): number {
  return clickRecords.filter((c) => c.productId === productId).length;
}
