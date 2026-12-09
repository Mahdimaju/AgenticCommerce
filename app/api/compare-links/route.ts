import { NextResponse } from "next/server";
import { runLinkComparison } from "@/lib/engine";
import {
  checkRateLimit,
  getCachedComparison,
  getClientIp,
  setCachedComparison,
} from "@/lib/security";
import { saveSearchSession } from "@/lib/store";

interface CompareLinksRequestBody {
  urls?: unknown;
}

export async function POST(request: Request) {
  let body: CompareLinksRequestBody;
  try {
    body = (await request.json()) as CompareLinksRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan JSON tidak valid." },
      { status: 400 }
    );
  }

  if (!Array.isArray(body.urls)) {
    return NextResponse.json(
      { error: "Sertakan daftar tautan produk dalam array urls." },
      { status: 400 }
    );
  }

  const urls = body.urls
    .filter((item): item is string => typeof item === "string")
    .map((u) => u.trim())
    .filter(Boolean);

  if (urls.length < 2 || urls.length > 3) {
    return NextResponse.json(
      { error: "Masukkan 2 hingga 3 tautan produk marketplace untuk dibandingkan." },
      { status: 400 }
    );
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit(`compare:${ip}`);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          "Batas 10 perbandingan per jam tercapai untuk alamat ini. Coba kembali beberapa saat lagi.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.resetAfterSec),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  const cacheKey = [...urls].sort().join("|");
  const cached = await getCachedComparison("links", cacheKey);
  if (cached) {
    return NextResponse.json(
      { ...cached, cached: true, durationMs: 8 },
      { headers: { "X-RateLimit-Remaining": String(rate.remaining) } }
    );
  }

  const outcome = await runLinkComparison(urls);
  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error, invalidIndex: outcome.invalidIndex },
      { status: 400 }
    );
  }

  await saveSearchSession(outcome.result);
  await setCachedComparison("links", cacheKey, outcome.result);

  return NextResponse.json(outcome.result, {
    headers: { "X-RateLimit-Remaining": String(rate.remaining) },
  });
}
