import { type NextRequest, NextResponse } from "next/server";
import { validateMarketplaceUrl } from "@/lib/security";
import { findProductById, recordAffiliateClick } from "@/lib/store";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ productId: string }> }
) {
  const { productId } = await context.params;
  const sessionId = request.nextUrl.searchParams.get("sessionId");
  const fallbackUrlParam = request.nextUrl.searchParams.get("url");
  const userAgent = request.headers.get("user-agent");

  const product = findProductById(productId);
  if (product) {
    const validated = validateMarketplaceUrl(product.affiliateUrl);
    if (!validated.ok) {
      return NextResponse.json(
        { error: "Tautan afiliasi produk tidak valid." },
        { status: 500 }
      );
    }

    // Fire-and-forget click recording before 302 redirect (per design.md Section 4)
    void recordAffiliateClick({
      sessionId,
      productId: product.id,
      marketplace: product.marketplace,
      userAgent,
    });

    return NextResponse.redirect(validated.url, 302);
  }

  // Ad-hoc compared marketplace links still pass strict SSRF whitelist validation before redirect
  if (fallbackUrlParam) {
    const validated = validateMarketplaceUrl(fallbackUrlParam);
    if (validated.ok) {
      void recordAffiliateClick({
        sessionId,
        productId,
        marketplace: validated.marketplace,
        userAgent,
      });
      return NextResponse.redirect(validated.url, 302);
    }
  }

  return NextResponse.json(
    { error: "Produk tidak ditemukan atau tautan tujuan tidak diizinkan." },
    { status: 404 }
  );
}
