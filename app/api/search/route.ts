import { NextResponse } from "next/server";
import { runNaturalSearch } from "@/lib/engine";
import {
  checkRateLimit,
  getCachedComparison,
  getClientIp,
  setCachedComparison,
} from "@/lib/security";
import { saveSearchSession } from "@/lib/store";
import type { ParsedCriteria } from "@/lib/types";

interface SearchRequestBody {
  query?: unknown;
  previousCriteria?: unknown;
}

export async function POST(request: Request) {
  let body: SearchRequestBody;
  try {
    body = (await request.json()) as SearchRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan JSON tidak valid." },
      { status: 400 }
    );
  }

  const query = typeof body.query === "string" ? body.query.trim() : "";
  if (query.length < 3) {
    return NextResponse.json(
      { error: "Tuliskan kebutuhan belanjamu minimal 3 karakter agar hasil akurat." },
      { status: 400 }
    );
  }
  if (query.length > 300) {
    return NextResponse.json(
      { error: "Panjang teks pencarian maksimal 300 karakter." },
      { status: 400 }
    );
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit(`search:${ip}`);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          "Batas 10 pencarian per jam tercapai untuk alamat ini. Coba kembali beberapa saat lagi.",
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

  const previousCriteria =
    body.previousCriteria && typeof body.previousCriteria === "object"
      ? (body.previousCriteria as ParsedCriteria)
      : null;

  if (!previousCriteria) {
    const cached = await getCachedComparison("search", query);
    if (cached) {
      return NextResponse.json(
        { ...cached, cached: true, durationMs: 8 },
        { headers: { "X-RateLimit-Remaining": String(rate.remaining) } }
      );
    }
  }

  const result = await runNaturalSearch(query, previousCriteria);
  await saveSearchSession(result);

  if (!previousCriteria && result.winners.length > 0) {
    await setCachedComparison("search", query, result);
  }

  return NextResponse.json(result, {
    headers: { "X-RateLimit-Remaining": String(rate.remaining) },
  });
}
