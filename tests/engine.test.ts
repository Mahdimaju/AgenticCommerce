import assert from "node:assert/strict";
import test from "node:test";
import { formatPricePerUnit, formatRupiah, SAMPLE_CATALOG } from "../lib/catalog.ts";
import {
  parseUserQueryDeterministic,
  retrieveCandidates,
  runLinkComparison,
  runNaturalSearch,
} from "../lib/engine.ts";
import {
  checkRateLimit,
  resetLocalRateLimitsForTest,
  validateMarketplaceUrl,
} from "../lib/security.ts";

test("parseUserQueryDeterministic extracts category, Indonesian price, must-have, and exclusions", () => {
  const parsed = parseUserQueryDeterministic(
    "pelembap kulit berminyak di bawah 120rb tanpa parfum"
  );
  assert.equal(parsed.category, "moisturizer");
  assert.equal(parsed.maxPrice, 120000);
  assert.ok(parsed.mustHave.includes("kulit berminyak"));
  assert.ok(parsed.exclude.includes("parfum"));
});

test("parseUserQueryDeterministic handles juta/jutaan and follow-up refinement", () => {
  const initial = parseUserQueryDeterministic("laptop mahasiswa 7 jutaan RAM 16GB");
  assert.equal(initial.category, "laptop");
  assert.equal(initial.maxPrice, 7500000);
  assert.ok(initial.mustHave.includes("ram 16gb"));

  const refined = parseUserQueryDeterministic("filter khusus tokopedia", initial);
  assert.equal(refined.category, "laptop");
  assert.equal(refined.marketplace, "tokopedia");
  assert.equal(refined.maxPrice, 7500000);
});

test("retrieveCandidates enforces hard price cap and fragrance exclusion", () => {
  const criteria = parseUserQueryDeterministic("sunscreen SPF 50 di bawah 100rb tanpa parfum");
  const candidates = retrieveCandidates(criteria, SAMPLE_CATALOG);
  assert.ok(candidates.length >= 1);
  for (const c of candidates) {
    assert.ok(c.product.price <= 100000);
    assert.notEqual(c.product.id, "sun-wardah-uv-shield");
  }
});

test("runNaturalSearch returns up to 3 distinct winners and zero em dashes", async () => {
  const result = await runNaturalSearch("pelembap kulit berminyak di bawah 120rb tanpa parfum");
  assert.equal(result.winners.length, 3);
  assert.equal(result.winners[0].badge, "Paling Sesuai");
  assert.equal(result.winners[1].badge, "Paling Hemat");
  assert.equal(result.winners[2].badge, "Alternatif Terbaik");
  assert.ok(!result.summary.includes("\u2014"));
  assert.ok(result.comparisonRows.length >= 4);
  assert.ok(result.thingsToWatch.length >= 1);
});

test("runNaturalSearch returns 0 winners for out-of-niche query even with price cap", async () => {
  const result = await runNaturalSearch("kamera dslr di bawah 50rb");
  assert.equal(result.winners.length, 0);
});

test("validateMarketplaceUrl blocks SSRF vectors and permits whitelisted marketplaces", () => {
  assert.equal(validateMarketplaceUrl("https://shopee.co.id/product/123").ok, true);
  assert.equal(validateMarketplaceUrl("https://www.tokopedia.com/official/item").ok, true);
  assert.equal(validateMarketplaceUrl("https://shop.tiktok.com/view/product/1").ok, true);
  assert.equal(validateMarketplaceUrl("https://www.blibli.com/p/item").ok, true);

  assert.equal(validateMarketplaceUrl("http://shopee.co.id/product/123").ok, false);
  assert.equal(validateMarketplaceUrl("https://127.0.0.1/admin").ok, false);
  assert.equal(validateMarketplaceUrl("https://localhost:3000/api").ok, false);
  assert.equal(validateMarketplaceUrl("https://shopee.co.id.evil.com/phish").ok, false);
  assert.equal(validateMarketplaceUrl("https://user:pass@tokopedia.com/item").ok, false);
  assert.equal(validateMarketplaceUrl("javascript:alert(1)").ok, false);
});

test("runLinkComparison compares 2-3 whitelisted links and rejects invalid domain", async () => {
  const valid = await runLinkComparison([
    "https://shopee.co.id/search?keyword=Skintific+5X+Ceramide+Barrier+Moisture+Gel+30g",
    "https://www.tokopedia.com/search?q=Glad2Glow+Centella+Allantoin+Soothing+Gel+55g",
  ]);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.result.winners.length, 2);
  }

  const invalid = await runLinkComparison([
    "https://shopee.co.id/product/a",
    "https://example.com/not-allowed",
  ]);
  assert.equal(invalid.ok, false);
});

test("checkRateLimit enforces 10 requests per hour per client IP", async () => {
  resetLocalRateLimitsForTest();
  for (let i = 0; i < 10; i += 1) {
    const res = await checkRateLimit("test-ip-1", 10);
    assert.equal(res.allowed, true);
  }
  const eleventh = await checkRateLimit("test-ip-1", 10);
  assert.equal(eleventh.allowed, false);
  assert.equal(eleventh.remaining, 0);
});

test("Rupiah and price-per-unit formatting works accurately", () => {
  assert.equal(formatRupiah(118000), "Rp118.000");
  const sample = SAMPLE_CATALOG[0];
  assert.equal(formatPricePerUnit(sample), "Rp3.933 / gram");
});
