"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { validateMarketplaceUrl } from "@/lib/security";
import type { ComparisonResult, ParsedCriteria, SearchHistoryItem } from "@/lib/types";
import { ComparisonResults } from "./ComparisonResults";
import { HistoryDrawer, TransparencyDialog } from "./Drawers";
import { CloseIcon, HistoryIcon, MenuIcon } from "./Icons";
import { ParallaxLayer, PinnedPipelineShowcase } from "./ParallaxStage";
import { SearchWorkbench, type WorkbenchMode } from "./SearchWorkbench";

const HISTORY_STORAGE_KEY = "belanjaai_history_v1";
const MAX_HISTORY_ITEMS = 12;
const EMPTY_HISTORY: SearchHistoryItem[] = [];

const historyListeners = new Set<() => void>();
let cachedHistoryRaw: string | null = null;
let cachedHistoryItems: SearchHistoryItem[] = EMPTY_HISTORY;

function subscribeHistory(listener: () => void): () => void {
  historyListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === HISTORY_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    historyListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getHistorySnapshot(): SearchHistoryItem[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw === cachedHistoryRaw) return cachedHistoryItems;
    cachedHistoryRaw = raw;
    if (!raw) {
      cachedHistoryItems = EMPTY_HISTORY;
      return cachedHistoryItems;
    }
    const parsed = JSON.parse(raw) as SearchHistoryItem[];
    cachedHistoryItems = Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY_ITEMS) : EMPTY_HISTORY;
    return cachedHistoryItems;
  } catch {
    return EMPTY_HISTORY;
  }
}

function getHistoryServerSnapshot(): SearchHistoryItem[] {
  return EMPTY_HISTORY;
}

function writeHistory(items: SearchHistoryItem[]): void {
  const trimmed = items.slice(0, MAX_HISTORY_ITEMS);
  const serialized = JSON.stringify(trimmed);
  cachedHistoryRaw = serialized;
  cachedHistoryItems = trimmed;
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors
  }
  historyListeners.forEach((listener) => listener());
}

type LastRequest =
  | { type: "search"; query: string; previousCriteria: ParsedCriteria | null }
  | { type: "links"; urls: string[] };

export function BelanjaApp() {
  const [mode, setMode] = useState<WorkbenchMode>("natural_search");
  const [query, setQuery] = useState("");
  const [urls, setUrls] = useState<string[]>(["", ""]);
  const [isLoading, setIsLoading] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [invalidUrlIndex, setInvalidUrlIndex] = useState<number | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const history = useSyncExternalStore(
    subscribeHistory,
    getHistorySnapshot,
    getHistoryServerSnapshot
  );
  const [historyOpen, setHistoryOpen] = useState(false);
  const [transparencyOpen, setTransparencyOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const lastRequestRef = useRef<LastRequest | null>(null);
  const workbenchRef = useRef<HTMLElement>(null);
  const resultsAnchorRef = useRef<HTMLDivElement>(null);

  // Close mobile menu on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const persistHistory = useCallback((nextResult: ComparisonResult) => {
    const entry: SearchHistoryItem = {
      sessionId: nextResult.sessionId,
      mode: nextResult.mode,
      query: nextResult.query,
      createdAt: nextResult.createdAt,
      winnerNames: nextResult.winners.map((w) => w.product.name),
      result: nextResult,
    };

    const current = getHistorySnapshot();
    const deduped = [entry, ...current.filter((item) => item.sessionId !== entry.sessionId)];
    writeHistory(deduped);
  }, []);

  const clearHistory = useCallback(() => {
    cachedHistoryRaw = null;
    cachedHistoryItems = EMPTY_HISTORY;
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    historyListeners.forEach((listener) => listener());
  }, []);

  const runProgressSequence = useCallback(async <T,>(work: () => Promise<T>): Promise<T> => {
    setProgressStep(0);
    const t1 = window.setTimeout(() => setProgressStep(1), 160);
    const t2 = window.setTimeout(() => setProgressStep(2), 340);
    try {
      const [data] = await Promise.all([
        work(),
        new Promise((resolve) => window.setTimeout(resolve, 460)),
      ]);
      setProgressStep(3);
      return data;
    } finally {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    }
  }, []);

  const executeSearch = useCallback(
    async (queryText: string, previousCriteria?: ParsedCriteria | null) => {
      const trimmed = queryText.trim();
      setValidationError(null);
      setInvalidUrlIndex(null);
      setApiError(null);

      if (trimmed.length < 3) {
        setValidationError("Tuliskan kebutuhan belanjamu minimal 3 karakter sebelum mencari.");
        return;
      }

      lastRequestRef.current = {
        type: "search",
        query: trimmed,
        previousCriteria: previousCriteria ?? null,
      };

      setIsLoading(true);
      try {
        const data = await runProgressSequence(async () => {
          const res = await fetch("/api/search", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              query: trimmed,
              previousCriteria: previousCriteria ?? null,
            }),
          });
          const payload = (await res.json()) as ComparisonResult & { error?: string };
          if (!res.ok) {
            throw new Error(payload.error || "Terjadi kendala saat menganalisis pencarian.");
          }
          return payload;
        });

        setResult(data);
        persistHistory(data);
        window.requestAnimationFrame(() => {
          resultsAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      } catch (err) {
        setApiError(
          err instanceof Error
            ? err.message
            : "Gagal terhubung ke server analisis. Periksa koneksi lalu coba lagi."
        );
      } finally {
        setIsLoading(false);
      }
    },
    [persistHistory, runProgressSequence]
  );

  const executeCompareLinks = useCallback(
    async (inputUrls: string[]) => {
      const cleaned = inputUrls.map((u) => u.trim()).filter(Boolean);
      setValidationError(null);
      setInvalidUrlIndex(null);
      setApiError(null);

      if (cleaned.length < 2) {
        setValidationError(
          "Masukkan minimal 2 tautan produk dari Shopee, Tokopedia, TikTok Shop, atau Blibli."
        );
        return;
      }

      for (let i = 0; i < cleaned.length; i += 1) {
        const check = validateMarketplaceUrl(cleaned[i]);
        if (!check.ok) {
          setInvalidUrlIndex(i);
          setValidationError(`Tautan #${i + 1}: ${check.reason}`);
          return;
        }
      }

      lastRequestRef.current = {
        type: "links",
        urls: inputUrls,
      };

      setIsLoading(true);
      try {
        const data = await runProgressSequence(async () => {
          const res = await fetch("/api/compare-links", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ urls: cleaned }),
          });
          const payload = (await res.json()) as ComparisonResult & {
            error?: string;
            invalidIndex?: number;
          };
          if (!res.ok) {
            if (typeof payload.invalidIndex === "number") {
              setInvalidUrlIndex(payload.invalidIndex);
              setValidationError(payload.error || "Salah satu tautan tidak valid.");
              return null;
            }
            throw new Error(payload.error || "Gagal membandingkan tautan produk.");
          }
          return payload;
        });

        if (data) {
          setResult(data);
          persistHistory(data);
          window.requestAnimationFrame(() => {
            resultsAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          });
        }
      } catch (err) {
        setApiError(
          err instanceof Error
            ? err.message
            : "Gagal memproses perbandingan tautan. Coba ulangi beberapa saat lagi."
        );
      } finally {
        setIsLoading(false);
      }
    },
    [persistHistory, runProgressSequence]
  );

  const jumpToWorkbench = (targetMode: WorkbenchMode) => {
    setMode(targetMode);
    setValidationError(null);
    setInvalidUrlIndex(null);
    setMobileMenuOpen(false);
    workbenchRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleTryExampleFromShowcase = (sampleQuery: string) => {
    setMode("natural_search");
    setQuery(sampleQuery);
    workbenchRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    void executeSearch(sampleQuery);
  };

  const handleRelaxFilters = () => {
    if (!result) return;
    const categoryWord = result.criteria.category || "pelembap";
    const relaxed =
      categoryWord === "moisturizer"
        ? "pelembap kulit berminyak"
        : categoryWord === "sunscreen"
          ? "sunscreen no whitecast"
          : categoryWord === "laptop"
            ? "laptop mahasiswa RAM 16GB"
            : categoryWord === "tws"
              ? "TWS ANC"
              : "pelembap kulit berminyak di bawah 120rb";
    setQuery(relaxed);
    void executeSearch(relaxed, null);
  };

  return (
    <div id="top" className="min-h-screen bg-[#FAFAFA] text-[#0F172A]">
      <a href="#main-content" className="skip-link">
        Langsung ke konten utama
      </a>

      {/* Compact Sticky Header (design.md wireframe: Wordmark + Cara Kerja + Bandingkan + Riwayat) */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-[#FFFFFF]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="inline-flex min-h-[44px] items-center font-display text-xl font-extrabold tracking-tight text-[#0F172A]"
          >
            <span>Belanja</span>
            <span className="text-[#0F766E]">AI</span>
          </a>

          <nav aria-label="Navigasi utama" className="hidden items-center gap-2 md:flex">
            <a
              href="#cara-kerja"
              className="inline-flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              Cara Kerja
            </a>
            <button
              type="button"
              onClick={() => jumpToWorkbench("link_compare")}
              className="inline-flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              Bandingkan Link
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#FAFAFA] px-3.5 text-sm font-semibold text-[#0F172A] hover:border-[#0F766E] hover:bg-[#F0FDFA]"
            >
              <HistoryIcon className="h-4 w-4 text-[#0F766E]" />
              <span>Riwayat</span>
              {history.length > 0 && (
                <span className="rounded bg-[#0F766E] px-1.5 py-0.5 text-xs font-bold tabular-nums text-[#FFFFFF]">
                  {history.length}
                </span>
              )}
            </button>
          </nav>

          {/* Labeled Mobile Menu Button (no bare hamburger per antislop-layoutmobile) */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#64748B] bg-[#FFFFFF] px-3.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F1F5F9] md:hidden"
          >
            {mobileMenuOpen ? (
              <CloseIcon className="h-4 w-4" />
            ) : (
              <MenuIcon className="h-4 w-4" />
            )}
            <span>{mobileMenuOpen ? "Tutup" : "Menu"}</span>
          </button>
        </div>

        {/* Reflowed Mobile Navigation Panel */}
        {mobileMenuOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Navigasi seluler"
            className="border-t border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1.5">
              <a
                href="#cara-kerja"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                Cara Kerja
              </a>
              <button
                type="button"
                onClick={() => jumpToWorkbench("natural_search")}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                Cari Kebutuhan
              </button>
              <button
                type="button"
                onClick={() => jumpToWorkbench("link_compare")}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                Bandingkan Link
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setHistoryOpen(true);
                }}
                className="flex min-h-[44px] items-center justify-between rounded-lg border border-[#CBD5E1] bg-[#FAFAFA] px-3 text-sm font-semibold text-[#0F172A]"
              >
                <span className="inline-flex items-center gap-2">
                  <HistoryIcon className="h-4 w-4 text-[#0F766E]" />
                  <span>Riwayat Pencarian</span>
                </span>
                {history.length > 0 && (
                  <span className="rounded bg-[#0F766E] px-2 py-0.5 text-xs font-bold tabular-nums text-[#FFFFFF]">
                    {history.length}
                  </span>
                )}
              </button>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" tabIndex={-1}>
        {/* Section 1: Hero + Live Workbench with Parallax Editorial Ledger */}
        <section
          ref={workbenchRef}
          id="workbench"
          aria-labelledby="hero-heading"
          className="relative overflow-x-clip py-10 sm:py-14 lg:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Primary Focal Column */}
              <div className="lg:col-span-8">
                <h1 id="hero-heading" className="hero-headline font-extrabold text-[#0F172A]">
                  Cari Produk Terbaik Tanpa Ribet Riset 1 Jam
                </h1>
                <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#334155] sm:text-lg">
                  Tulis kebutuhan belanjamu atau tempel 2 sampai 3 tautan Shopee, Tokopedia, TikTok
                  Shop, dan Blibli. BelanjaAI menyaring kecocokan kriteria, harga per satuan, serta
                  ringkasan keluhan pembeli dalam satu layar.
                </p>

                <div className="mt-7">
                  <SearchWorkbench
                    mode={mode}
                    onModeChange={(next) => {
                      setMode(next);
                      setValidationError(null);
                      setInvalidUrlIndex(null);
                    }}
                    query={query}
                    onQueryChange={setQuery}
                    urls={urls}
                    onUrlsChange={setUrls}
                    isLoading={isLoading}
                    progressStep={progressStep}
                    validationError={validationError}
                    invalidUrlIndex={invalidUrlIndex}
                    onSubmitSearch={(override) => void executeSearch(override ?? query, null)}
                    onSubmitLinks={(override) => void executeCompareLinks(override ?? urls)}
                  />
                </div>
              </div>

              {/* Counter-Scrolling Editorial Research Ledger (Parallax Depth on Desktop) */}
              <aside
                aria-label="Ringkasan metode pemeriksaan BelanjaAI"
                className="lg:col-span-4 lg:pt-4"
              >
                <ParallaxLayer speed={-28}>
                  <div className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-5">
                    <p className="font-display text-sm font-bold text-[#0F172A]">
                      Yang diperiksa sebelum rekomendasi muncul
                    </p>
                    <dl className="mt-4 divide-y divide-[#E2E8F0] text-sm">
                      <div className="pb-3.5">
                        <dt className="flex items-baseline gap-2 font-semibold text-[#0F172A]">
                          <span className="font-display text-xs font-bold tabular-nums text-[#0F766E]">
                            01
                          </span>
                          <span>Harga riil per satuan</span>
                        </dt>
                        <dd className="mt-1 pl-6 text-xs leading-relaxed text-[#475569]">
                          Membandingkan biaya per ml, gram, atau GB RAM agar ukuran kemasan kecil
                          tidak menipu terlihat lebih murah.
                        </dd>
                      </div>
                      <div className="py-3.5">
                        <dt className="flex items-baseline gap-2 font-semibold text-[#0F172A]">
                          <span className="font-display text-xs font-bold tabular-nums text-[#0F766E]">
                            02
                          </span>
                          <span>Keluhan pembeli berulang</span>
                        </dt>
                        <dd className="mt-1 pl-6 text-xs leading-relaxed text-[#475569]">
                          Menyorot risiko seperti tekstur lengket, baterai cepat habis, atau RAM
                          tidak bisa di-upgrade dalam kotak peringatan.
                        </dd>
                      </div>
                      <div className="pt-3.5">
                        <dt className="flex items-baseline gap-2 font-semibold text-[#0F172A]">
                          <span className="font-display text-xs font-bold tabular-nums text-[#0F766E]">
                            03
                          </span>
                          <span>Batas maksimal 3 kandidat</span>
                        </dt>
                        <dd className="mt-1 pl-6 text-xs leading-relaxed text-[#475569]">
                          Hanya Paling Sesuai, Paling Hemat, dan Alternatif Terbaik supaya kamu
                          bisa memutuskan tanpa lelah memilih.
                        </dd>
                      </div>
                    </dl>
                  </div>
                </ParallaxLayer>

                <ParallaxLayer speed={16} className="mt-4">
                  <div className="rounded-xl border border-[#B45309]/40 bg-[#FEF3C7] p-4 text-xs leading-relaxed text-[#92400E]">
                    <p className="font-display font-bold">Catatan Katalog MVP</p>
                    <p className="mt-1">
                      Niche aktif saat ini mencakup Skincare (pelembap, sunscreen) dan Gadget
                      (laptop mahasiswa, TWS ANC) dari katalog sampel terkurasi.
                    </p>
                  </div>
                </ParallaxLayer>
              </aside>
            </div>
          </div>
        </section>

        {/* Section 2: Live Results Workspace */}
        <div ref={resultsAnchorRef} className="scroll-mt-20">
          <ComparisonResults
            result={result}
            error={apiError}
            isLoading={isLoading}
            onRetry={() => {
              const last = lastRequestRef.current;
              if (!last) return;
              if (last.type === "search") {
                void executeSearch(last.query, last.previousCriteria);
              } else {
                void executeCompareLinks(last.urls);
              }
            }}
            onRefine={(followUp) => {
              setQuery(followUp);
              void executeSearch(followUp, result?.criteria ?? null);
            }}
            onRelaxFilters={handleRelaxFilters}
            onClearResult={() => {
              setResult(null);
              setApiError(null);
            }}
          />
        </div>

        {/* Section 3: Full Sticky/Pinned Parallax Showcase (Cara Kerja) */}
        <PinnedPipelineShowcase onTryExample={handleTryExampleFromShowcase} />

        {/* Section 4: Asymmetric Deep-Teal Parallax Band (Two Modes Contrasted) */}
        <section
          id="fitur-bandingkan"
          aria-labelledby="dua-cara-heading"
          className="on-dark-surface overflow-x-clip bg-[#0B4F4A] py-16 text-[#FFFFFF] md:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#CCFBF1]">Dua Skenario Belanja</p>
              <h2 id="dua-cara-heading" className="section-headline mt-2 font-bold text-[#FFFFFF]">
                Mulai dari rasa bingung, atau langsung adu 3 tab di keranjangmu
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-10">
              <ParallaxLayer speed={18}>
                <div className="flex h-full flex-col justify-between rounded-xl border border-[#FFFFFF]/20 bg-[#FFFFFF]/8 p-6 sm:p-8">
                  <div>
                    <span className="font-display text-xs font-bold tabular-nums text-[#CCFBF1]">
                      Mode 01
                    </span>
                    <h3 className="mt-2 font-display text-xl font-bold text-[#FFFFFF]">
                      Belum tahu merek apa yang cocok
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#CCFBF1] sm:text-base">
                      Tulis batasanmu seperti jenis kulit, anggaran maksimal, atau kapasitas RAM.
                      BelanjaAI memfilter katalog dan langsung memberi 3 opsi terbaik beserta
                      pilihan untuk mempersempit hasil lanjutan.
                    </p>
                  </div>
                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={() => jumpToWorkbench("natural_search")}
                      className="min-h-[44px] rounded-lg bg-[#FFFFFF] px-5 py-2.5 text-sm font-semibold text-[#0B4F4A] transition-colors hover:bg-[#CCFBF1]"
                    >
                      Mulai Cari Kebutuhan
                    </button>
                  </div>
                </div>
              </ParallaxLayer>

              <ParallaxLayer speed={-22}>
                <div className="flex h-full flex-col justify-between rounded-xl border border-[#FFFFFF]/25 bg-[#FFFFFF] p-6 text-[#0F172A] sm:p-8">
                  <div>
                    <span className="font-display text-xs font-bold tabular-nums text-[#0F766E]">
                      Mode 02
                    </span>
                    <h3 className="mt-2 font-display text-xl font-bold text-[#0F172A]">
                      Sudah punya 2 sampai 3 kandidat di keranjang
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#334155] sm:text-base">
                      Tempel tautan produk dari Shopee, Tokopedia, TikTok Shop, atau Blibli. Kamu
                      langsung mendapat tabel perbandingan berdampingan, perhitungan harga per
                      satuan, dan ringkasan risiko tiap kandidat.
                    </p>
                  </div>
                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={() => jumpToWorkbench("link_compare")}
                      className="min-h-[44px] rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#115E59]"
                    >
                      Buka Pembanding Link
                    </button>
                  </div>
                </div>
              </ParallaxLayer>
            </div>
          </div>
        </section>

        {/* Section 5: Editorial Scope & Transparency Ledger (C-3 content-driven, zero fake stats/testimonials) */}
        <section
          id="cakupan"
          aria-labelledby="cakupan-heading"
          className="border-t border-[#E2E8F0] bg-[#FAFAFA] py-16 md:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <p className="text-sm font-semibold text-[#0F766E]">Transparansi Produk</p>
                <h2 id="cakupan-heading" className="section-headline mt-2 font-bold text-[#0F172A]">
                  Fokus ke satu keputusan tepat, bukan halaman penuh iklan
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#334155]">
                  BelanjaAI dibangun untuk pembeli Indonesia yang ingin memeriksa kecocokan
                  spesifikasi dan keluhan nyata sebelum checkout. Pembayaran tetap kamu selesaikan
                  langsung di aplikasi marketplace pilihanmu.
                </p>
                <button
                  type="button"
                  onClick={() => setTransparencyOpen(true)}
                  className="mt-6 min-h-[44px] rounded-lg border border-[#0F766E] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
                >
                  Baca Kebijakan Afiliasi & Privasi
                </button>
              </div>

              <div className="lg:col-span-7">
                <div className="overflow-hidden rounded-xl border border-[#CBD5E1] bg-[#FFFFFF]">
                  <dl className="divide-y divide-[#E2E8F0]">
                    <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-3 sm:gap-4">
                      <dt className="text-xs font-semibold text-[#475569]">Cakupan Niche MVP</dt>
                      <dd className="text-sm font-medium text-[#0F172A] sm:col-span-2">
                        Skincare harian (pelembap, sunscreen) dan Gadget/Elektronik (laptop
                        mahasiswa, TWS ANC)
                      </dd>
                    </div>
                    <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-3 sm:gap-4">
                      <dt className="text-xs font-semibold text-[#475569]">Marketplace Didukung</dt>
                      <dd className="text-sm font-medium text-[#0F172A] sm:col-span-2">
                        Shopee, Tokopedia, TikTok Shop, dan Blibli (hanya tautan HTTPS resmi)
                      </dd>
                    </div>
                    <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-3 sm:gap-4">
                      <dt className="text-xs font-semibold text-[#475569]">Model Pendapatan</dt>
                      <dd className="text-sm font-medium text-[#0F172A] sm:col-span-2">
                        Komisi afiliasi dari marketplace saat transaksi selesai, tanpa tambahan
                        biaya di harga produk
                      </dd>
                    </div>
                    <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-3 sm:gap-4">
                      <dt className="text-xs font-semibold text-[#475569]">Batas Penggunaan</dt>
                      <dd className="text-sm font-medium text-[#0F172A] sm:col-span-2">
                        10 pencarian per jam per alamat untuk pengguna anonim, dengan cache hasil
                        pencarian populer selama 12 jam
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Compact Content-Driven Footer (NOT a 4-column template) */}
      <footer className="border-t border-[#E2E8F0] bg-[#FFFFFF] py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div>
            <a
              href="#top"
              className="inline-flex items-center font-display text-lg font-extrabold tracking-tight text-[#0F172A]"
            >
              <span>Belanja</span>
              <span className="text-[#0F766E]">AI</span>
            </a>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#475569]">
              Asisten riset belanja Indonesia. Tautan ke toko marketplace dapat menggunakan tautan
              afiliasi tanpa menambah harga yang kamu bayar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <button
              type="button"
              onClick={() => jumpToWorkbench("natural_search")}
              className="min-h-[44px] px-1 font-medium text-[#334155] hover:text-[#0F766E] hover:underline"
            >
              Cari Kebutuhan
            </button>
            <button
              type="button"
              onClick={() => jumpToWorkbench("link_compare")}
              className="min-h-[44px] px-1 font-medium text-[#334155] hover:text-[#0F766E] hover:underline"
            >
              Bandingkan Link
            </button>
            <a
              href="#cara-kerja"
              className="inline-flex min-h-[44px] items-center px-1 font-medium text-[#334155] hover:text-[#0F766E] hover:underline"
            >
              Cara Kerja
            </a>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="min-h-[44px] px-1 font-medium text-[#334155] hover:text-[#0F766E] hover:underline"
            >
              Riwayat
            </button>
            <button
              type="button"
              onClick={() => setTransparencyOpen(true)}
              className="min-h-[44px] px-1 font-medium text-[#334155] hover:text-[#0F766E] hover:underline"
            >
              Transparansi Afiliasi
            </button>
          </div>
        </div>
      </footer>

      <HistoryDrawer
        open={historyOpen}
        items={history}
        onClose={() => setHistoryOpen(false)}
        onSelect={(item) => {
          setResult(item.result);
          setMode(item.mode);
          if (item.mode === "natural_search") {
            setQuery(item.query);
          }
          window.requestAnimationFrame(() => {
            resultsAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          });
        }}
        onClearAll={clearHistory}
      />

      <TransparencyDialog open={transparencyOpen} onClose={() => setTransparencyOpen(false)} />
    </div>
  );
}
