import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { generateEmbedding } from "@/lib/engine";
import { validateMarketplaceUrl } from "@/lib/security";
import { insertProduct } from "@/lib/store";
import type { Marketplace, Product, ProductCategory } from "@/lib/types";

const ALLOWED_CATEGORIES: ProductCategory[] = [
  "moisturizer",
  "sunscreen",
  "laptop",
  "tws",
  "powerbank",
];

function verifyAdminToken(authHeader: string | null): { ok: boolean; status: number; error?: string } {
  const expected = process.env.ADMIN_API_KEY?.trim();
  if (!expected) {
    return {
      ok: false,
      status: 503,
      error: "ADMIN_API_KEY belum dikonfigurasi di server.",
    };
  }

  const provided = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, status: 401, error: "Token otorisasi admin tidak valid." };
  }
  return { ok: true, status: 200 };
}

export async function POST(request: Request) {
  const auth = verifyAdminToken(request.headers.get("authorization"));
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const brand = typeof body.brand === "string" ? body.brand.trim() : "";
  const category = body.category as ProductCategory;
  const price = typeof body.price === "number" ? body.price : Number.NaN;
  const affiliateUrl = typeof body.affiliateUrl === "string" ? body.affiliateUrl.trim() : "";

  if (!name || !brand || !ALLOWED_CATEGORIES.includes(category) || !Number.isFinite(price) || price <= 0) {
    return NextResponse.json(
      {
        error:
          "Field wajib tidak lengkap atau tidak valid (name, brand, category, price > 0, affiliateUrl).",
      },
      { status: 400 }
    );
  }

  const urlCheck = validateMarketplaceUrl(affiliateUrl);
  if (!urlCheck.ok) {
    return NextResponse.json({ error: urlCheck.reason }, { status: 400 });
  }

  const specs =
    body.specs && typeof body.specs === "object"
      ? (body.specs as Record<string, string>)
      : {};

  const product: Product = {
    id: `prod-${crypto.randomUUID().slice(0, 8)}`,
    name,
    brand,
    category,
    price: Math.round(price),
    unitSize: typeof body.unitSize === "string" && body.unitSize.trim() ? body.unitSize.trim() : "1 unit",
    unitAmount: typeof body.unitAmount === "number" && body.unitAmount > 0 ? body.unitAmount : 1,
    unitLabel: typeof body.unitLabel === "string" && body.unitLabel.trim() ? body.unitLabel.trim() : "unit",
    imageUrl: typeof body.imageUrl === "string" && body.imageUrl.startsWith("https://") ? body.imageUrl : null,
    marketplace: (urlCheck.marketplace as Marketplace),
    isOfficialStore: Boolean(body.isOfficialStore ?? true),
    affiliateUrl: urlCheck.url,
    specs,
    tags: Array.isArray(body.tags)
      ? body.tags.filter((t): t is string => typeof t === "string")
      : [category, brand.toLowerCase()],
    reviewSummary: {
      rating: typeof body.rating === "number" ? body.rating : 4.7,
      reviewCount: typeof body.reviewCount === "number" ? body.reviewCount : 0,
      pros: Array.isArray(body.pros)
        ? body.pros.filter((p): p is string => typeof p === "string")
        : ["Produk terkurasi di katalog BelanjaAI"],
      cons: Array.isArray(body.cons)
        ? body.cons.filter((c): c is string => typeof c === "string")
        : ["Periksa detail promo dan ongkir di halaman toko"],
      commonComplaints: Array.isArray(body.commonComplaints)
        ? body.commonComplaints.filter((c): c is string => typeof c === "string")
        : [],
    },
  };

  const embedding = await generateEmbedding(
    `${product.name} ${product.brand} ${product.category} ${Object.values(product.specs).join(" ")}`
  );

  const saved = await insertProduct(product, embedding);

  return NextResponse.json(
    {
      product,
      persistedTo: saved.persistedTo,
      embeddingGenerated: embedding !== null,
    },
    { status: 201 }
  );
}
