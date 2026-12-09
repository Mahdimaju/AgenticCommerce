"use client";

import { useRef, useState, type FormEvent } from "react";
import { formatRupiah, MARKETPLACE_LABEL } from "@/lib/catalog";
import type { ComparisonResult, WinnerBadge, WinnerProduct } from "@/lib/types";
import {
  AlertIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  ExternalArrowIcon,
} from "./Icons";

const BADGE_STYLES: Record<WinnerBadge, string> = {
  "Paling Sesuai": "bg-[#0F766E] text-[#FFFFFF]",
  "Paling Hemat": "bg-[#15803D] text-[#FFFFFF]",
  "Alternatif Terbaik": "bg-[#334155] text-[#FFFFFF]",
};

const QUICK_REFINEMENTS = [
  "Cari yang ukurannya lebih besar",
  "Lebih murah",
  "Filter khusus Tokopedia",
  "Filter khusus Shopee",
];

interface ComparisonResultsProps {
  result: ComparisonResult | null;
  error: string | null;
  isLoading: boolean;
  onRetry: () => void;
  onRefine: (followUpQuery: string) => void;
  onRelaxFilters: () => void;
  onClearResult: () => void;
}

function buildAffiliateHref(winner: WinnerProduct, sessionId: string): string {
  const params = new URLSearchParams({ sessionId });
  if (winner.product.id.startsWith("ext-")) {
    params.set("url", winner.product.affiliateUrl);
  }
  return `/api/go/${encodeURIComponent(winner.product.id)}?${params.toString()}`;
}

function ProductVisual({ winner }: { winner: WinnerProduct }) {
  const { product } = winner;
  const monogram = product.brand
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (product.imageUrl) {
    return (
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#FAFAFA]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={product.imageUrl}
          alt={`Foto produk ${product.name}`}
          width={400}
          height={300}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  // Honest placeholder per R-23 & user confirmation (A1), ready to swap when catalog image_url exists
  return (
    <div
      className="flex aspect-[4/3] w-full flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4"
      role="img"
      aria-label={`Placeholder visual produk ${product.name} (${product.unitSize})`}
    >
      <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
        <span className="font-semibold text-[#0F172A]">{product.brand}</span>
        <span className="rounded border border-[#CBD5E1] bg-[#FFFFFF] px-2 py-0.5 font-medium text-[#334155]">
          {product.unitSize}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-[#CBD5E1] bg-[#FFFFFF] font-display text-lg font-bold text-[#0F766E]">
          {monogram}
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-[#334155]">
            {MARKETPLACE_LABEL[product.marketplace]}
            {product.isOfficialStore ? " Official" : ""}
          </p>
          <p className="mt-0.5 text-xs text-[#475569]">
            Foto asli dimuat dari katalog produk
          </p>
        </div>
      </div>
    </div>
  );
}

export function ComparisonResults({
  result,
  error,
  isLoading,
  onRetry,
  onRefine,
  onRelaxFilters,
  onClearResult,
}: ComparisonResultsProps) {
  const [followUp, setFollowUp] = useState("");
  const [showStickyBar, setShowStickyBar] = useState(true);
  const [activeCardIdx, setActiveCardIdx] = useState(0);
  const carouselRef = useRef<HTMLDivElement>(null);

  if (error && !isLoading) {
    return (
      <section
        aria-live="assertive"
        className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 lg:px-8"
      >
        <div className="rounded-xl border border-[#B45309] bg-[#FEF3C7] p-6 text-[#92400E]">
          <div className="flex items-start gap-3">
            <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg font-bold">
                Analisis belum bisa diselesaikan
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed">{error}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onRetry}
                  className="min-h-[44px] rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-semibold text-[#FFFFFF] hover:bg-[#115E59]"
                >
                  Coba Lagi
                </button>
                <button
                  type="button"
                  onClick={onClearResult}
                  className="min-h-[44px] rounded-lg border border-[#92400E] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#92400E] hover:bg-[#FFFBEB]"
                >
                  Tutup Pesan
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!result) return null;

  const hasWinners = result.winners.length > 0;

  const scrollCarouselTo = (index: number) => {
    const bounded = Math.max(0, Math.min(result.winners.length - 1, index));
    setActiveCardIdx(bounded);
    const container = carouselRef.current;
    if (!container) return;
    const child = container.children[bounded] as HTMLElement | undefined;
    child?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
  };

  const handleFollowUpSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = followUp.trim();
    if (!trimmed) return;
    onRefine(trimmed);
    setFollowUp("");
  };

  return (
    <section
      id="hasil-rekomendasi"
      aria-labelledby="hasil-heading"
      className={`mx-auto max-w-6xl px-4 pt-2 sm:px-6 lg:px-8 ${
        hasWinners && showStickyBar ? "pb-36 sm:pb-32" : "pb-16"
      }`}
    >
      {/* Honest source disclosure + timing metadata */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-3 text-xs text-[#334155]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#0F172A]">
            {result.sourceMode === "live"
              ? "Mode Live AI & Katalog"
              : "Mode Sampel Katalog Lokal (16 produk MVP Skincare & Gadget)"}
          </span>
          <span aria-hidden="true">&middot;</span>
          <span className="tabular-nums">
            {result.cached ? `Dari cache (${result.durationMs} md)` : `Selesai dalam ${result.durationMs} md`}
          </span>
        </div>
        <button
          type="button"
          onClick={onClearResult}
          className="min-h-[44px] rounded px-2 font-semibold text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
        >
          Reset Hasil
        </button>
      </div>

      {/* Parsed Criteria Bar */}
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-[#475569]">Kriteria terbaca:</span>
        {result.criteria.category && (
          <span className="rounded border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1 font-medium text-[#0F172A]">
            Kategori: {result.criteria.category}
          </span>
        )}
        {result.criteria.maxPrice !== null && (
          <span className="rounded border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1 font-medium tabular-nums text-[#0F172A]">
            Maks. {formatRupiah(result.criteria.maxPrice)}
          </span>
        )}
        {result.criteria.marketplace && (
          <span className="rounded border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1 font-medium text-[#0F172A]">
            Toko: {MARKETPLACE_LABEL[result.criteria.marketplace]}
          </span>
        )}
        {result.criteria.mustHave.map((item) => (
          <span
            key={item}
            className="rounded border border-[#0F766E]/30 bg-[#F0FDFA] px-2.5 py-1 font-medium text-[#0F766E]"
          >
            Wajib: {item}
          </span>
        ))}
        {result.criteria.exclude.map((item) => (
          <span
            key={item}
            className="rounded border border-[#B45309]/40 bg-[#FEF3C7] px-2.5 py-1 font-medium text-[#92400E]"
          >
            Hindari: {item}
          </span>
        ))}
      </div>

      {/* Executive Summary */}
      <div className="mt-5 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-5 sm:p-6">
        <h2 id="hasil-heading" className="font-display text-lg font-bold text-[#0F172A]">
          Ringkasan Rekomendasi
        </h2>
        <p className="mt-2 text-base leading-relaxed text-[#334155]">{result.summary}</p>
      </div>

      {/* Honest Empty State (R-27) */}
      {!hasWinners ? (
        <div className="mt-6 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-6 text-left">
          <h3 className="font-display text-lg font-bold text-[#0F172A]">
            Belum ada produk yang memenuhi semua batasan ketat tersebut
          </h3>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#475569]">
            Katalog sampel MVP saat ini mencakup kategori pelembap, sunscreen, laptop mahasiswa,
            dan TWS ANC. Kamu bisa melonggarkan batas harga atau mencoba kata kunci yang lebih luas.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onRelaxFilters}
              className="min-h-[44px] rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#115E59]"
            >
              Longgarkan Batas Harga & Filter
            </button>
            <button
              type="button"
              onClick={() => onRefine("pelembap kulit berminyak di bawah 120rb tanpa parfum")}
              className="min-h-[44px] rounded-lg border border-[#64748B] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Lihat Contoh Pelembap &le; 120rb
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile Carousel Controls (WCAG 2.5.7 single-pointer alternative to swipe) */}
          {result.winners.length > 1 && (
            <div className="mt-6 flex items-center justify-between md:hidden">
              <span className="text-sm font-semibold text-[#0F172A] tabular-nums">
                Kandidat {activeCardIdx + 1} dari {result.winners.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollCarouselTo(activeCardIdx - 1)}
                  disabled={activeCardIdx === 0}
                  aria-label="Kandidat sebelumnya"
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#64748B] bg-[#FFFFFF] text-[#0F172A] disabled:opacity-40"
                >
                  <ChevronLeftIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarouselTo(activeCardIdx + 1)}
                  disabled={activeCardIdx >= result.winners.length - 1}
                  aria-label="Kandidat berikutnya"
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#64748B] bg-[#FFFFFF] text-[#0F172A] disabled:opacity-40"
                >
                  <ChevronRightIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* 3 Winner Cards: Mobile snap-carousel -> Tablet 2-col (lead spans 2) -> Desktop 3-col */}
          <div
            ref={carouselRef}
            className="mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:mt-6 md:grid md:grid-cols-2 md:overflow-visible md:pb-0 lg:grid-cols-3"
          >
            {result.winners.map((winner, idx) => {
              const isPrimaryWinner = idx === 0;
              return (
                <article
                  key={winner.product.id}
                  className={`flex w-[88%] shrink-0 snap-start flex-col justify-between rounded-xl bg-[#FFFFFF] p-5 md:w-auto md:shrink ${
                    isPrimaryWinner
                      ? "border-2 border-[#0F766E] shadow-sm md:col-span-2 lg:col-span-1"
                      : "border border-[#CBD5E1]"
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded px-2.5 py-1 text-xs font-semibold ${BADGE_STYLES[winner.badge]}`}
                      >
                        {winner.badge}
                      </span>
                      <span className="text-xs font-semibold tabular-nums text-[#475569]">
                        {winner.matchLabel}
                      </span>
                    </div>

                    <div className="mt-4">
                      <ProductVisual winner={winner} />
                    </div>

                    <h3 className="mt-4 font-display text-lg font-bold leading-snug text-[#0F172A]">
                      {winner.product.name}
                    </h3>

                    <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                      <p className="font-display text-2xl font-bold tabular-nums text-[#0F172A]">
                        {winner.product.price > 0
                          ? formatRupiah(winner.product.price)
                          : "Cek harga di toko"}
                      </p>
                      <span className="rounded bg-[#F0FDFA] px-2 py-0.5 text-xs font-semibold tabular-nums text-[#0F766E]">
                        {winner.pricePerUnitText}
                      </span>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[#334155]">
                      {winner.reason}
                    </p>

                    <div className="mt-4 space-y-2">
                      <p className="text-xs font-semibold text-[#0F172A]">Kelebihan utama</p>
                      <ul className="space-y-1.5 text-sm text-[#334155]">
                        {winner.highlights.map((pro) => (
                          <li key={pro} className="flex items-start gap-2">
                            <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                            <span>{pro}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-4 rounded-lg border border-[#B45309]/40 bg-[#FEF3C7] p-3 text-xs leading-relaxed text-[#92400E]">
                      <span className="font-bold">Perlu diperhatikan: </span>
                      {winner.watchOut}
                    </div>
                  </div>

                  <div className="mt-5 pt-2">
                    <a
                      href={buildAffiliateHref(winner, result.sessionId)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                        isPrimaryWinner
                          ? "bg-[#0F766E] text-[#FFFFFF] hover:bg-[#115E59] active:bg-[#0B4F4A]"
                          : "border border-[#0F766E] bg-[#FFFFFF] text-[#0F766E] hover:bg-[#F0FDFA] active:bg-[#CCFBF1]"
                      }`}
                    >
                      <span>Cek di {MARKETPLACE_LABEL[winner.product.marketplace]}</span>
                      <ExternalArrowIcon className="h-4 w-4 shrink-0" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Box: Yang Perlu Diperhatikan (Common Buyer Complaints) */}
          {result.thingsToWatch.length > 0 && (
            <div className="mt-8 rounded-xl border border-[#B45309] bg-[#FEF3C7] p-5 sm:p-6">
              <div className="flex items-center gap-2.5 text-[#92400E]">
                <AlertIcon className="h-5 w-5 shrink-0 text-[#B45309]" />
                <h3 className="font-display text-base font-bold sm:text-lg">
                  Yang Perlu Diperhatikan Sebelum Checkout
                </h3>
              </div>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#92400E]">
                {result.thingsToWatch.map((complaint) => (
                  <li key={complaint}>{complaint}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Side-by-Side Comparison Table */}
          {result.comparisonRows.length > 0 && (
            <div className="mt-8 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-5 py-4">
                <h3 className="font-display text-base font-bold text-[#0F172A] sm:text-lg">
                  Tabel Perbandingan Spesifikasi
                </h3>
                <span className="text-xs text-[#475569] sm:hidden">
                  Geser tabel ke samping untuk melihat semua kolom
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <caption className="sr-only">
                    Perbandingan spesifikasi antar produk rekomendasi BelanjaAI
                  </caption>
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#FAFAFA]">
                      <th
                        scope="col"
                        className="w-44 px-5 py-3.5 text-xs font-semibold text-[#475569]"
                      >
                        Parameter
                      </th>
                      {result.winners.map((w) => (
                        <th
                          key={w.product.id}
                          scope="col"
                          className="px-5 py-3.5 font-display text-sm font-bold text-[#0F172A]"
                        >
                          <span className="block text-xs font-semibold text-[#0F766E]">
                            {w.badge}
                          </span>
                          <span className="mt-0.5 block">{w.product.name}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {result.comparisonRows.map((row) => (
                      <tr key={row.parameter} className="hover:bg-[#FAFAFA]">
                        <th
                          scope="row"
                          className="px-5 py-3.5 text-xs font-semibold text-[#334155]"
                        >
                          {row.parameter}
                        </th>
                        {row.values.map((val, colIdx) => (
                          <td
                            key={`${row.parameter}-${colIdx}`}
                            className="px-5 py-3.5 text-sm tabular-nums text-[#0F172A]"
                          >
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sticky Bottom Follow-Up Refinement Bar (design.md Section 5 #4) */}
          {result.mode === "natural_search" && (
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#CBD5E1] bg-[#FFFFFF] px-4 py-3 shadow-lg pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="mx-auto max-w-6xl">
                {!showStickyBar ? (
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#334155]">
                      Ingin mempersempit rekomendasi ini?
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowStickyBar(true)}
                      className="min-h-[44px] rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#115E59]"
                    >
                      Buka Filter Lanjutan
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_REFINEMENTS.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            disabled={isLoading}
                            onClick={() => onRefine(chip)}
                            className="min-h-[44px] rounded border border-[#CBD5E1] bg-[#FAFAFA] px-3 py-2 text-xs font-medium text-[#0F172A] hover:border-[#0F766E] hover:bg-[#F0FDFA] disabled:opacity-60"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowStickyBar(false)}
                        aria-label="Sembunyikan bilah filter lanjutan"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                      >
                        <CloseIcon className="h-4 w-4" />
                      </button>
                    </div>
                    <form
                      onSubmit={handleFollowUpSubmit}
                      className="flex flex-col gap-2 sm:flex-row sm:items-center"
                    >
                      <label
                        htmlFor="followup-input"
                        className="shrink-0 text-xs font-semibold text-[#334155]"
                      >
                        Lanjutan:
                      </label>
                      <input
                        id="followup-input"
                        type="text"
                        value={followUp}
                        onChange={(e) => setFollowUp(e.target.value)}
                        disabled={isLoading}
                        placeholder='Misal: "cari yang ukurannya lebih besar" atau "maks 100rb"'
                        className="min-h-[44px] flex-1 rounded-lg border border-[#64748B] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0F766E]"
                      />
                      <button
                        type="submit"
                        disabled={isLoading || !followUp.trim()}
                        className="min-h-[44px] rounded-lg bg-[#0F766E] px-5 py-2 text-sm font-semibold text-[#FFFFFF] hover:bg-[#115E59] disabled:opacity-50"
                      >
                        Persempit Hasil
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
