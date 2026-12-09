import { formatPricePerUnit, formatRupiah, MARKETPLACE_LABEL } from "./catalog.ts";
import { validateMarketplaceUrl } from "./security.ts";
import { getLocalProducts } from "./store.ts";
import type {
  ComparisonResult,
  ComparisonRow,
  Marketplace,
  ParsedCriteria,
  Product,
  ProductCategory,
  WinnerBadge,
  WinnerProduct,
} from "./types.ts";

const CATEGORY_KEYWORDS: Array<{ category: ProductCategory; terms: string[] }> = [
  {
    category: "moisturizer",
    terms: ["pelembap", "pelembab", "moisturizer", "ceramide", "skin barrier", "moisture gel"],
  },
  {
    category: "sunscreen",
    terms: ["sunscreen", "tabir surya", "sunblock", "spf", "whitecast", "uv shield"],
  },
  {
    category: "laptop",
    terms: ["laptop", "notebook", "ryzen", "core i3", "core i5", "vivobook", "workplus", "ideapad", "axioo"],
  },
  {
    category: "tws",
    terms: ["tws", "earphone", "earbud", "anc", "noise cancelling", "soundcore", "moondrop", "earfun"],
  },
  {
    category: "powerbank",
    terms: ["powerbank", "power bank", "charger"],
  },
];

function parseIndonesianPrice(text: string): { maxPrice: number | null; minPrice: number | null } {
  const lower = text.toLowerCase();

  // Match patterns like "di bawah 120rb", "maks 7 juta", "7jt", "7,5 jt", "500.000", "7 jutaan"
  const jutaanMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*jutaan/);
  if (jutaanMatch) {
    const base = Number(jutaanMatch[1].replace(",", "."));
    if (!Number.isNaN(base)) {
      return { maxPrice: Math.round((base + 0.5) * 1_000_000), minPrice: null };
    }
  }

  const jtMatch = lower.match(/(?:di\s*bawah|bawah|maks(?:imal)?|under|budget|<=?)?\s*(\d+(?:[.,]\d+)?)\s*(?:jt|juta)\b/);
  if (jtMatch) {
    const val = Number(jtMatch[1].replace(",", "."));
    if (!Number.isNaN(val)) {
      return { maxPrice: Math.round(val * 1_000_000), minPrice: null };
    }
  }

  const rbMatch = lower.match(/(?:di\s*bawah|bawah|maks(?:imal)?|under|budget|<=?)?\s*(\d+(?:[.,]\d+)?)\s*(?:rb|ribu|k)\b/);
  if (rbMatch) {
    const val = Number(rbMatch[1].replace(",", "."));
    if (!Number.isNaN(val)) {
      return { maxPrice: Math.round(val * 1_000), minPrice: null };
    }
  }

  const rpMatch = lower.match(/rp\.?\s*(\d{2,3}(?:\.\d{3})+)/);
  if (rpMatch) {
    const val = Number(rpMatch[1].replace(/\./g, ""));
    if (!Number.isNaN(val)) {
      return { maxPrice: val, minPrice: null };
    }
  }

  return { maxPrice: null, minPrice: null };
}

function detectMarketplace(lower: string): Marketplace | null {
  if (lower.includes("shopee")) return "shopee";
  if (lower.includes("tokopedia") || lower.includes("tokped")) return "tokopedia";
  if (lower.includes("tiktok")) return "tiktok";
  if (lower.includes("blibli")) return "blibli";
  return null;
}

export function parseUserQueryDeterministic(
  rawQuery: string,
  previousCriteria?: ParsedCriteria | null
): ParsedCriteria {
  const lower = rawQuery.toLowerCase();

  let category: ProductCategory | null = null;
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.terms.some((t) => lower.includes(t))) {
      category = entry.category;
      break;
    }
  }

  const { maxPrice: parsedMax, minPrice: parsedMin } = parseIndonesianPrice(lower);
  const marketplace = detectMarketplace(lower);
  const officialOnly = /official|toko resmi|garansi resmi/.test(lower);
  const preferLargerSize = /lebih besar|ukuran besar|isi banyak|50ml|55g|ram 16|16gb/.test(lower);

  const mustHave: string[] = [];
  const exclude: string[] = [];

  if (/berminyak|oily|oil control/.test(lower)) mustHave.push("kulit berminyak");
  if (/sensitif|kemerahan/.test(lower)) mustHave.push("kulit sensitif");
  if (/jerawat|acne/.test(lower)) mustHave.push("acne-prone");
  if (/no whitecast|tanpa whitecast/.test(lower)) mustHave.push("no whitecast");
  if (/spf\s*50/.test(lower)) mustHave.push("spf 50");
  if (/16\s*gb|ram 16/.test(lower)) mustHave.push("ram 16gb");
  if (/anc|noise cancel/.test(lower)) mustHave.push("anc");
  if (/multipoint/.test(lower)) mustHave.push("multipoint");
  if (/ringan|enteng/.test(lower)) mustHave.push("ringan");
  if (/matte/.test(lower)) mustHave.push("matte");
  if (/baterai awet/.test(lower)) mustHave.push("baterai awet");

  if (/(?:tanpa|bebas|no|non)\s+(?:parfum|fragrance|pewangi)/.test(lower)) {
    exclude.push("parfum");
  }
  if (/(?:tanpa|bebas|no|non)\s+alkohol/.test(lower)) {
    exclude.push("alkohol");
  }

  // Merge follow-up refinement criteria cleanly when previousCriteria is supplied
  let maxPrice = parsedMax;
  if (previousCriteria) {
    if (!category) category = previousCriteria.category;
    if (maxPrice === null) {
      if (/lebih murah|lebih hemat/.test(lower) && previousCriteria.maxPrice) {
        maxPrice = Math.round(previousCriteria.maxPrice * 0.8);
      } else {
        maxPrice = previousCriteria.maxPrice;
      }
    }
    for (const item of previousCriteria.mustHave) {
      if (!mustHave.includes(item)) mustHave.push(item);
    }
    for (const item of previousCriteria.exclude) {
      if (!exclude.includes(item)) exclude.push(item);
    }
  }

  return {
    category,
    maxPrice,
    minPrice: parsedMin ?? previousCriteria?.minPrice ?? null,
    marketplace: marketplace ?? previousCriteria?.marketplace ?? null,
    officialOnly: officialOnly || Boolean(previousCriteria?.officialOnly),
    preferLargerSize: preferLargerSize || Boolean(previousCriteria?.preferLargerSize),
    mustHave,
    exclude,
    semanticQuery: rawQuery.trim(),
  };
}

async function callGeminiJson<T>(prompt: string): Promise<T | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
        signal: AbortSignal.timeout(4500),
      }
    );

    if (!res.ok) return null;
    const payload = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function generateEmbedding(text: string): Promise<number[] | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: { parts: [{ text }] },
        }),
        signal: AbortSignal.timeout(3500),
      }
    );
    if (!res.ok) return null;
    const payload = (await res.json()) as { embedding?: { values?: number[] } };
    return payload.embedding?.values ?? null;
  } catch {
    return null;
  }
}

export async function parseUserQuery(
  rawQuery: string,
  previousCriteria?: ParsedCriteria | null
): Promise<{ criteria: ParsedCriteria; usedLiveAi: boolean }> {
  const deterministic = parseUserQueryDeterministic(rawQuery, previousCriteria);

  if (!process.env.GEMINI_API_KEY?.trim()) {
    return { criteria: deterministic, usedLiveAi: false };
  }

  const prompt = [
    "Ubah permintaan belanja pengguna Indonesia berikut menjadi JSON ketat.",
    "Field wajib: category ('moisturizer'|'sunscreen'|'laptop'|'tws'|'powerbank'|null), maxPrice (number|null dalam Rupiah), mustHave (string[]), exclude (string[]), semanticQuery (string).",
    previousCriteria
      ? `Kriteria sebelumnya: ${JSON.stringify(previousCriteria)}`
      : "",
    `Permintaan pengguna: ${rawQuery}`,
  ].join("\n");

  const aiParsed = await callGeminiJson<Partial<ParsedCriteria>>(prompt);
  if (!aiParsed) {
    return { criteria: deterministic, usedLiveAi: false };
  }

  return {
    criteria: {
      ...deterministic,
      category: aiParsed.category ?? deterministic.category,
      maxPrice:
        typeof aiParsed.maxPrice === "number" ? aiParsed.maxPrice : deterministic.maxPrice,
      mustHave:
        Array.isArray(aiParsed.mustHave) && aiParsed.mustHave.length > 0
          ? aiParsed.mustHave
          : deterministic.mustHave,
      exclude:
        Array.isArray(aiParsed.exclude) && aiParsed.exclude.length > 0
          ? aiParsed.exclude
          : deterministic.exclude,
      semanticQuery: aiParsed.semanticQuery || deterministic.semanticQuery,
    },
    usedLiveAi: true,
  };
}

interface ScoredCandidate {
  product: Product;
  score: number;
  matchedCount: number;
  totalChecks: number;
}

function productHasExcludedIngredient(product: Product, excluded: string): boolean {
  const ex = excluded.toLowerCase();
  if (ex === "parfum" || ex === "fragrance") {
    const parfumSpec = (product.specs["Bebas Parfum"] || "").toLowerCase();
    if (parfumSpec.includes("mengandung")) return true;
    if (product.tags.includes("parfum") || product.tags.includes("fragrance")) return true;
  }
  if (ex === "alkohol") {
    const specText = Object.values(product.specs).join(" ").toLowerCase();
    if (specText.includes("mengandung alkohol")) return true;
  }
  return false;
}

const STOPWORDS = new Set([
  "di",
  "dan",
  "yang",
  "untuk",
  "dengan",
  "tanpa",
  "bebas",
  "bawah",
  "maks",
  "maksimal",
  "budget",
  "harga",
  "cari",
  "produk",
  "toko",
  "official",
  "filter",
  "khusus",
  "lebih",
  "besar",
  "murah",
  "hemat",
  "rb",
  "ribu",
  "jt",
  "juta",
  "jutaan",
  "rp",
  "under",
]);

export function retrieveCandidates(
  criteria: ParsedCriteria,
  products: Product[] = getLocalProducts()
): ScoredCandidate[] {
  const queryTokens = criteria.semanticQuery
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && !/^\d+$/.test(token) && !STOPWORDS.has(token));

  const filtered = products.filter((product) => {
    if (criteria.category && product.category !== criteria.category) return false;
    if (criteria.maxPrice !== null && product.price > criteria.maxPrice) return false;
    if (criteria.minPrice !== null && product.price < criteria.minPrice) return false;
    if (criteria.marketplace && product.marketplace !== criteria.marketplace) return false;
    if (criteria.officialOnly && !product.isOfficialStore) return false;
    for (const ex of criteria.exclude) {
      if (productHasExcludedIngredient(product, ex)) return false;
    }
    return true;
  });

  const scored: Array<ScoredCandidate & { tokenHits: number }> = filtered.map((product) => {
    const searchable = [
      product.name,
      product.brand,
      product.category,
      product.unitSize,
      ...product.tags,
      ...Object.values(product.specs),
    ]
      .join(" ")
      .toLowerCase();

    let score = 0;
    let matchedCount = 0;
    let totalChecks = 0;
    let tokenHits = 0;

    if (criteria.category) {
      totalChecks += 1;
      matchedCount += 1;
      score += 20;
    }

    if (criteria.maxPrice !== null) {
      totalChecks += 1;
      matchedCount += 1;
      // Slight bonus for staying comfortably within budget
      const headroom = (criteria.maxPrice - product.price) / Math.max(criteria.maxPrice, 1);
      score += 12 + Math.min(8, headroom * 10);
    }

    for (const req of criteria.mustHave) {
      totalChecks += 1;
      if (searchable.includes(req.toLowerCase())) {
        matchedCount += 1;
        score += 18;
      }
    }

    const excludeCount = criteria.exclude.length;
    totalChecks += excludeCount;
    matchedCount += excludeCount;
    score += excludeCount * 10;

    for (const token of queryTokens) {
      if (searchable.includes(token)) {
        tokenHits += 1;
        score += 5;
      }
    }

    if (criteria.preferLargerSize) {
      score += Math.min(25, product.unitAmount * 0.45);
    }

    score += product.reviewSummary.rating * 2;

    return {
      product,
      score,
      matchedCount,
      totalChecks: Math.max(1, totalChecks),
      tokenHits,
    };
  });

  // When no known category matched, require at least one real keyword hit so unrelated products never match by price alone
  const meaningful = criteria.category
    ? scored
    : scored.filter((item) => item.tokenHits > 0);

  return meaningful
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((item) => ({
      product: item.product,
      score: item.score,
      matchedCount: item.matchedCount,
      totalChecks: item.totalChecks,
    }));
}

function buildComparisonRows(winners: WinnerProduct[]): ComparisonRow[] {
  const products = winners.map((w) => w.product);
  const rows: ComparisonRow[] = [
    {
      parameter: "Harga Estimasi",
      values: products.map((p) => formatRupiah(p.price)),
    },
    {
      parameter: "Harga per Unit",
      values: winners.map((w) => w.pricePerUnitText),
    },
    {
      parameter: "Marketplace",
      values: products.map(
        (p) => `${MARKETPLACE_LABEL[p.marketplace]}${p.isOfficialStore ? " (Official)" : ""}`
      ),
    },
  ];

  const specKeys = Array.from(
    new Set(products.flatMap((p) => Object.keys(p.specs)))
  ).slice(0, 4);

  for (const key of specKeys) {
    rows.push({
      parameter: key,
      values: products.map((p) => p.specs[key] || "Tidak dicantumkan"),
    });
  }

  return rows;
}

export async function generateComparison(params: {
  mode: "natural_search" | "link_compare";
  query: string;
  criteria: ParsedCriteria;
  candidates: ScoredCandidate[];
  usedLiveAi: boolean;
  startedAt: number;
}): Promise<ComparisonResult> {
  const sessionId = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  if (params.candidates.length === 0) {
    return {
      sessionId,
      mode: params.mode,
      query: params.query,
      criteria: params.criteria,
      summary:
        "Belum ada kandidat di katalog saat ini yang memenuhi semua batasan sekaligus. Coba longgarkan batas harga atau hapus salah satu filter agar kandidat terbaik bisa dibandingkan.",
      winners: [],
      comparisonRows: [],
      thingsToWatch: [],
      sourceMode: params.usedLiveAi ? "live" : "sample_fallback",
      cached: false,
      durationMs: Math.max(1, Date.now() - params.startedAt),
      createdAt,
    };
  }

  const picked: Array<{ badge: WinnerBadge; item: ScoredCandidate }> = [];
  const usedIds = new Set<string>();

  // 1. Paling Sesuai: highest overall match score
  const bestMatch = params.candidates[0];
  picked.push({ badge: "Paling Sesuai", item: bestMatch });
  usedIds.add(bestMatch.product.id);

  // 2. Paling Hemat: lowest price-per-unit (or lowest price) among remaining
  const remainingForBudget = params.candidates.filter((c) => !usedIds.has(c.product.id));
  if (remainingForBudget.length > 0) {
    const cheapest = [...remainingForBudget].sort((a, b) => {
      const unitA = a.product.price / Math.max(1, a.product.unitAmount);
      const unitB = b.product.price / Math.max(1, b.product.unitAmount);
      return unitA - unitB;
    })[0];
    picked.push({ badge: "Paling Hemat", item: cheapest });
    usedIds.add(cheapest.product.id);
  }

  // 3. Alternatif Terbaik: next highest scored distinct candidate
  const remainingForAlt = params.candidates.filter((c) => !usedIds.has(c.product.id));
  if (remainingForAlt.length > 0) {
    picked.push({ badge: "Alternatif Terbaik", item: remainingForAlt[0] });
    usedIds.add(remainingForAlt[0].product.id);
  }

  const winners: WinnerProduct[] = picked.map(({ badge, item }) => {
    const p = item.product;
    const pricePerUnitText = formatPricePerUnit(p);
    const matchLabel =
      params.mode === "link_compare"
        ? `Skor kecocokan ${Math.min(98, Math.round(78 + p.reviewSummary.rating * 4))}/100`
        : `${item.matchedCount}/${item.totalChecks} kriteria cocok`;

    let reason = p.reviewSummary.pros[0];
    if (badge === "Paling Sesuai") {
      reason = `Paling mendekati kriteria utamamu dengan nilai ${pricePerUnitText} dan catatan ulasan stabil (${p.reviewSummary.rating}/5).`;
    } else if (badge === "Paling Hemat") {
      reason = `Biaya per satuan paling efisien (${pricePerUnitText}) dengan total harga ${formatRupiah(p.price)} tanpa mengorbankan fungsi inti.`;
    } else {
      reason = `Alternatif kuat bila kamu mengutamakan ${p.reviewSummary.pros[0].toLowerCase()}.`;
    }

    return {
      badge,
      product: p,
      pricePerUnitText,
      matchLabel,
      reason,
      highlights: [
        p.reviewSummary.pros[0] || "Spesifikasi utama sesuai kebutuhan",
        p.reviewSummary.pros[1] || `Tersedia di ${MARKETPLACE_LABEL[p.marketplace]} Official`,
      ],
      watchOut:
        p.reviewSummary.cons[0] ||
        p.reviewSummary.commonComplaints[0] ||
        "Periksa ongkos kirim dan promo toko sebelum checkout.",
    };
  });

  const comparisonRows = buildComparisonRows(winners);
  const thingsToWatch = Array.from(
    new Set(winners.flatMap((w) => w.product.reviewSummary.commonComplaints))
  ).slice(0, 4);

  const topWinner = winners[0];
  const budgetWinner = winners.find((w) => w.badge === "Paling Hemat");

  let summary =
    params.mode === "link_compare"
      ? `Dari ${winners.length} tautan produk yang dibandingkan, ${topWinner.product.name} (${formatRupiah(topWinner.product.price)}) unggul untuk kesesuaian fitur harian.` +
        (budgetWinner
          ? ` Jika prioritasmu efisiensi biaya per unit, ${budgetWinner.product.name} lebih hemat di ${budgetWinner.pricePerUnitText}.`
          : "")
      : `Untuk pencarian "${params.query}", ${topWinner.product.name} (${formatRupiah(topWinner.product.price)}) menjadi opsi paling seimbang.` +
        (budgetWinner
          ? ` Kalau fokus utamamu hemat biaya per pemakaian, ${budgetWinner.product.name} menawarkan harga ${budgetWinner.pricePerUnitText}.`
          : "");

  // Optionally enrich executive summary with Gemini when key is configured
  let liveAiUsed = params.usedLiveAi;
  if (process.env.GEMINI_API_KEY?.trim()) {
    const llmSummary = await callGeminiJson<{ summary?: string }>(
      [
        "Tulis ringkasan keputusan belanja bahasa Indonesia (2 kalimat singkat, lugas, tanpa em dash, tanpa kata hiperbolis).",
        `Permintaan: ${params.query}`,
        `Kandidat terpilih: ${JSON.stringify(
          winners.map((w) => ({
            badge: w.badge,
            name: w.product.name,
            price: w.product.price,
            pricePerUnit: w.pricePerUnitText,
            watchOut: w.watchOut,
          }))
        )}`,
        'Balas JSON: {"summary": "..."}',
      ].join("\n")
    );
    if (llmSummary?.summary) {
      summary = llmSummary.summary.replace(/\u2014/g, ", ");
      liveAiUsed = true;
    }
  }

  return {
    sessionId,
    mode: params.mode,
    query: params.query,
    criteria: params.criteria,
    summary,
    winners,
    comparisonRows,
    thingsToWatch,
    sourceMode: liveAiUsed ? "live" : "sample_fallback",
    cached: false,
    durationMs: Math.max(1, Date.now() - params.startedAt),
    createdAt,
  };
}

function humanizeSlug(urlStr: string): string {
  try {
    const parsed = new URL(urlStr);
    const q = parsed.searchParams.get("keyword") || parsed.searchParams.get("q");
    if (q) return q.replace(/\+/g, " ").trim();
    const segments = parsed.pathname.split("/").filter(Boolean);
    const candidate = segments[segments.length - 1] || segments[0] || parsed.hostname;
    return decodeURIComponent(candidate)
      .replace(/[-_]+/g, " ")
      .replace(/\.[a-z0-9]+$/i, "")
      .trim();
  } catch {
    return "Produk Marketplace";
  }
}

export async function resolveProductFromMarketplaceUrl(
  rawUrl: string
): Promise<{ ok: true; product: Product; matchedCatalog: boolean } | { ok: false; reason: string }> {
  const validation = validateMarketplaceUrl(rawUrl);
  if (!validation.ok) {
    return { ok: false, reason: validation.reason };
  }

  const slugText = humanizeSlug(validation.url).toLowerCase();
  const catalog = getLocalProducts();

  // First try exact or strong token match against curated catalog
  let bestProduct: Product | null = null;
  let bestHits = 0;

  const slugTokens = slugText.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
  for (const product of catalog) {
    if (product.affiliateUrl === validation.url) {
      return { ok: true, product, matchedCatalog: true };
    }
    const hay = `${product.name} ${product.brand} ${product.id}`.toLowerCase();
    const hits = slugTokens.filter((token) => hay.includes(token)).length;
    if (hits > bestHits) {
      bestHits = hits;
      bestProduct = product;
    }
  }

  if (bestProduct && bestHits >= 2) {
    return {
      ok: true,
      product: {
        ...bestProduct,
        marketplace: validation.marketplace,
        affiliateUrl: validation.url,
      },
      matchedCatalog: true,
    };
  }

  // Fallback: build an honest extracted entry from the whitelisted URL slug (without inventing fake price/reviews)
  const readableTitle = humanizeSlug(validation.url)
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  const extracted: Product = {
    id: `ext-${crypto.randomUUID().slice(0, 8)}`,
    name: readableTitle || `Produk ${MARKETPLACE_LABEL[validation.marketplace]}`,
    brand: MARKETPLACE_LABEL[validation.marketplace],
    category: "moisturizer",
    price: 0,
    unitSize: "Periksa halaman toko",
    unitAmount: 0,
    unitLabel: "unit",
    imageUrl: null,
    marketplace: validation.marketplace,
    isOfficialStore: false,
    affiliateUrl: validation.url,
    specs: {
      "Sumber Data": `Tautan ${MARKETPLACE_LABEL[validation.marketplace]} (metadata publik terbatas)`,
      "Harga": "Belum terbaca otomatis; cek harga terbaru di halaman toko",
      "Status Katalog": "Di luar katalog sampel terkurasi",
    },
    tags: slugTokens,
    reviewSummary: {
      rating: 0,
      reviewCount: 0,
      pros: [
        `Tautan terverifikasi berasal dari domain resmi ${MARKETPLACE_LABEL[validation.marketplace]}`,
        "Dapat dibandingkan langsung berdampingan dengan tautan kandidat lain",
      ],
      cons: [
        "Harga dan ringkasan ulasan marketplace tidak terbuka untuk scraping otomatis; periksa tab toko asli sebelum checkout",
      ],
      commonComplaints: [
        "Pastikan memeriksa ongkos kirim, biaya layanan, dan status Official Store langsung di halaman marketplace.",
      ],
    },
  };

  return { ok: true, product: extracted, matchedCatalog: false };
}

export async function runNaturalSearch(
  query: string,
  previousCriteria?: ParsedCriteria | null
): Promise<ComparisonResult> {
  const startedAt = Date.now();
  const { criteria, usedLiveAi } = await parseUserQuery(query, previousCriteria);
  const candidates = retrieveCandidates(criteria);
  return generateComparison({
    mode: "natural_search",
    query,
    criteria,
    candidates,
    usedLiveAi,
    startedAt,
  });
}

export async function runLinkComparison(urls: string[]): Promise<
  | { ok: true; result: ComparisonResult }
  | { ok: false; error: string; invalidIndex?: number }
> {
  const startedAt = Date.now();
  const cleaned = urls.map((u) => u.trim()).filter(Boolean);

  if (cleaned.length < 2 || cleaned.length > 3) {
    return {
      ok: false,
      error: "Masukkan 2 hingga 3 tautan produk untuk dibandingkan.",
    };
  }

  const resolvedProducts: Product[] = [];
  for (let i = 0; i < cleaned.length; i += 1) {
    const resolved = await resolveProductFromMarketplaceUrl(cleaned[i]);
    if (!resolved.ok) {
      return {
        ok: false,
        error: `Tautan #${i + 1}: ${resolved.reason}`,
        invalidIndex: i,
      };
    }
    resolvedProducts.push(resolved.product);
  }

  const candidates: ScoredCandidate[] = resolvedProducts.map((product, index) => ({
    product,
    score: (product.reviewSummary.rating || 3) * 10 - index,
    matchedCount: product.price > 0 ? 3 : 1,
    totalChecks: 3,
  }));

  const criteria: ParsedCriteria = {
    category: resolvedProducts[0]?.category ?? null,
    maxPrice: null,
    minPrice: null,
    marketplace: null,
    officialOnly: false,
    preferLargerSize: false,
    mustHave: ["perbandingan tautan"],
    exclude: [],
    semanticQuery: cleaned.join(" vs "),
  };

  const result = await generateComparison({
    mode: "link_compare",
    query: `Perbandingan ${cleaned.length} tautan produk`,
    criteria,
    candidates,
    usedLiveAi: false,
    startedAt,
  });

  return { ok: true, result };
}
