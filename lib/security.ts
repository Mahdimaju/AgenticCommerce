import type { ComparisonResult, Marketplace } from "./types.ts";

const ALLOWED_MARKETPLACE_HOSTS: Array<{ suffix: string; marketplace: Marketplace }> = [
  { suffix: "shopee.co.id", marketplace: "shopee" },
  { suffix: "shp.ee", marketplace: "shopee" },
  { suffix: "tokopedia.com", marketplace: "tokopedia" },
  { suffix: "tokopedia.link", marketplace: "tokopedia" },
  { suffix: "tiktok.com", marketplace: "tiktok" },
  { suffix: "blibli.com", marketplace: "blibli" },
];

export type UrlValidationResult =
  | { ok: true; url: string; marketplace: Marketplace; hostname: string }
  | { ok: false; reason: string };

function isIpLiteral(hostname: string): boolean {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return true;
  if (hostname.includes(":") || hostname.startsWith("[")) return true;
  return false;
}

export function validateMarketplaceUrl(rawInput: string): UrlValidationResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, reason: "Tautan tidak boleh kosong." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "Format URL tidak valid. Sertakan https:// di awal tautan." };
  }

  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "Hanya tautan HTTPS yang diizinkan demi keamanan." };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: "URL dengan kredensial tidak diizinkan." };
  }

  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || isIpLiteral(host)) {
    return { ok: false, reason: "Alamat lokal atau IP tidak diizinkan." };
  }

  const match = ALLOWED_MARKETPLACE_HOSTS.find(
    (entry) => host === entry.suffix || host.endsWith(`.${entry.suffix}`)
  );

  if (!match) {
    return {
      ok: false,
      reason:
        "Domain belum didukung. Gunakan tautan dari Shopee, Tokopedia, TikTok Shop, atau Blibli.",
    };
  }

  return {
    ok: true,
    url: parsed.toString(),
    marketplace: match.marketplace,
    hostname: host,
  };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

// shortcut: in-memory rate limit and cache reset on serverless cold start; configure UPSTASH_REDIS_REST_URL for shared multi-instance persistence.
const localRateBuckets = new Map<string, { count: number; resetAt: number }>();
const localResultCache = new Map<string, { value: ComparisonResult; expiresAt: number }>();

const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_SEC = 3600;
const CACHE_TTL_SEC = 12 * 3600;

async function upstashCommand(args: Array<string | number>): Promise<unknown> {
  const baseUrl = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!baseUrl || !token) return null;

  const res = await fetch(baseUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(2000),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as { result?: unknown };
  return data.result ?? null;
}

export async function checkRateLimit(
  clientKey: string,
  limit: number = RATE_LIMIT_MAX
): Promise<{ allowed: boolean; remaining: number; resetAfterSec: number }> {
  const redisKey = `belanjaai:rl:${clientKey}`;

  try {
    const count = await upstashCommand(["INCR", redisKey]);
    if (typeof count === "number") {
      if (count === 1) {
        await upstashCommand(["EXPIRE", redisKey, RATE_LIMIT_WINDOW_SEC]);
      }
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
        resetAfterSec: RATE_LIMIT_WINDOW_SEC,
      };
    }
  } catch {
    // Fall through to local bucket if Upstash is temporarily unreachable
  }

  const now = Date.now();
  const existing = localRateBuckets.get(clientKey);
  if (!existing || existing.resetAt <= now) {
    localRateBuckets.set(clientKey, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_SEC * 1000,
    });
    return { allowed: true, remaining: limit - 1, resetAfterSec: RATE_LIMIT_WINDOW_SEC };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    resetAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export function resetLocalRateLimitsForTest(): void {
  localRateBuckets.clear();
  localResultCache.clear();
}

function normalizeCacheKey(scope: string, input: string): string {
  return `belanjaai:cache:${scope}:${input.trim().toLowerCase().replace(/\s+/g, " ")}`;
}

export async function getCachedComparison(
  scope: string,
  input: string
): Promise<ComparisonResult | null> {
  const key = normalizeCacheKey(scope, input);

  try {
    const raw = await upstashCommand(["GET", key]);
    if (typeof raw === "string") {
      return JSON.parse(raw) as ComparisonResult;
    }
  } catch {
    // Fall back to local cache
  }

  const local = localResultCache.get(key);
  if (!local) return null;
  if (local.expiresAt <= Date.now()) {
    localResultCache.delete(key);
    return null;
  }
  return local.value;
}

export async function setCachedComparison(
  scope: string,
  input: string,
  result: ComparisonResult
): Promise<void> {
  const key = normalizeCacheKey(scope, input);

  try {
    await upstashCommand(["SET", key, JSON.stringify(result), "EX", CACHE_TTL_SEC]);
  } catch {
    // Fall back to local cache
  }

  localResultCache.set(key, {
    value: result,
    expiresAt: Date.now() + CACHE_TTL_SEC * 1000,
  });
}
