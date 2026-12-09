"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { AlertIcon, CheckIcon, LinkIcon, SearchIcon } from "./Icons";

export type WorkbenchMode = "natural_search" | "link_compare";

const EXAMPLE_QUERIES = [
  "Pelembap kulit berminyak di bawah 120rb tanpa parfum",
  "Sunscreen no whitecast SPF 50 di bawah 100rb",
  "Laptop mahasiswa 7 jutaan RAM 16GB",
  "TWS ANC di bawah 500rb",
];

const EXAMPLE_LINK_SETS: Array<{ label: string; urls: string[] }> = [
  {
    label: "Contoh 3 link moisturizer",
    urls: [
      "https://shopee.co.id/search?keyword=Skintific+5X+Ceramide+Barrier+Moisture+Gel+30g",
      "https://shop.tiktok.com/search?q=The+Originote+Hyalucera+Moisturizer+50ml",
      "https://www.tokopedia.com/search?q=Glad2Glow+Centella+Allantoin+Soothing+Gel+55g",
    ],
  },
  {
    label: "Contoh 2 link laptop 7jt",
    urls: [
      "https://www.tokopedia.com/search?q=Advan+Workplus+Ryzen+5+6600H+16GB+512GB",
      "https://shopee.co.id/search?keyword=Axioo+Hype+5+AMD+Ryzen+5+16GB+512GB",
    ],
  },
];

interface SearchWorkbenchProps {
  mode: WorkbenchMode;
  onModeChange: (mode: WorkbenchMode) => void;
  query: string;
  onQueryChange: (value: string) => void;
  urls: string[];
  onUrlsChange: (urls: string[]) => void;
  isLoading: boolean;
  progressStep: number;
  validationError: string | null;
  invalidUrlIndex: number | null;
  onSubmitSearch: (queryOverride?: string) => void;
  onSubmitLinks: (urlsOverride?: string[]) => void;
}

const PROGRESS_LABELS: Record<WorkbenchMode, string[]> = {
  natural_search: [
    "Memahami kriteria harga dan spesifikasi...",
    "Menyaring kandidat produk di katalog...",
    "Membandingkan harga per unit dan ringkasan ulasan...",
  ],
  link_compare: [
    "Memverifikasi domain marketplace yang diizinkan...",
    "Mengambil metadata dan spesifikasi produk...",
    "Menyusun tabel perbandingan dan keluhan pembeli...",
  ],
};

export function SearchWorkbench({
  mode,
  onModeChange,
  query,
  onQueryChange,
  urls,
  onUrlsChange,
  isLoading,
  progressStep,
  validationError,
  invalidUrlIndex,
  onSubmitSearch,
  onSubmitLinks,
}: SearchWorkbenchProps) {
  const [showThirdUrl, setShowThirdUrl] = useState(urls.length >= 3);
  const tabSearchRef = useRef<HTMLButtonElement>(null);
  const tabLinksRef = useRef<HTMLButtonElement>(null);

  const visibleCount = showThirdUrl || urls.length >= 3 ? 3 : 2;
  const visibleUrls = Array.from({ length: visibleCount }, (_, i) => urls[i] ?? "");

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const next: WorkbenchMode = mode === "natural_search" ? "link_compare" : "natural_search";
      onModeChange(next);
      if (next === "natural_search") {
        tabSearchRef.current?.focus();
      } else {
        tabLinksRef.current?.focus();
      }
    }
  };

  const handleSearchFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmitSearch();
  };

  const handleLinksFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmitLinks(visibleUrls);
  };

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSubmitSearch();
    }
  };

  const updateUrlAt = (index: number, value: string) => {
    const next = [...visibleUrls];
    next[index] = value;
    onUrlsChange(next);
  };

  const toggleThirdUrl = () => {
    if (visibleCount === 2) {
      setShowThirdUrl(true);
      onUrlsChange([visibleUrls[0], visibleUrls[1], ""]);
    } else {
      setShowThirdUrl(false);
      onUrlsChange([visibleUrls[0], visibleUrls[1]]);
    }
  };

  const applyExampleLinks = (sampleUrls: string[]) => {
    setShowThirdUrl(sampleUrls.length >= 3);
    onUrlsChange(sampleUrls);
    onSubmitLinks(sampleUrls);
  };

  const steps = PROGRESS_LABELS[mode];

  return (
    <div className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-4 shadow-sm sm:p-6">
      {/* Mode Switcher (ARIA Tabs per A11Y-PATTERNS) */}
      <div
        role="tablist"
        aria-label="Mode pencarian BelanjaAI"
        className="grid grid-cols-2 gap-2 rounded-lg bg-[#F1F5F9] p-1"
      >
        <button
          ref={tabSearchRef}
          id="tab-natural-search"
          type="button"
          role="tab"
          aria-selected={mode === "natural_search"}
          aria-controls="panel-natural-search"
          tabIndex={mode === "natural_search" ? 0 : -1}
          onKeyDown={handleTabKeyDown}
          onClick={() => onModeChange("natural_search")}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-xs font-semibold transition-colors sm:gap-2 sm:px-3 sm:text-sm ${
            mode === "natural_search"
              ? "bg-[#FFFFFF] text-[#0F172A] shadow-xs"
              : "text-[#334155] hover:text-[#0F172A]"
          }`}
        >
          <SearchIcon className="h-4 w-4 shrink-0 text-[#0F766E]" />
          <span>Cari Kebutuhan</span>
        </button>
        <button
          ref={tabLinksRef}
          id="tab-link-compare"
          type="button"
          role="tab"
          aria-selected={mode === "link_compare"}
          aria-controls="panel-link-compare"
          tabIndex={mode === "link_compare" ? 0 : -1}
          onKeyDown={handleTabKeyDown}
          onClick={() => onModeChange("link_compare")}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-xs font-semibold transition-colors sm:gap-2 sm:px-3 sm:text-sm ${
            mode === "link_compare"
              ? "bg-[#FFFFFF] text-[#0F172A] shadow-xs"
              : "text-[#334155] hover:text-[#0F172A]"
          }`}
        >
          <LinkIcon className="h-4 w-4 shrink-0 text-[#0F766E]" />
          <span>Bandingkan Link</span>
        </button>
      </div>

      {/* Tab Panel 1: Natural Language Shopping */}
      <div
        id="panel-natural-search"
        role="tabpanel"
        aria-labelledby="tab-natural-search"
        hidden={mode !== "natural_search"}
        className="mt-5"
      >
        <form onSubmit={handleSearchFormSubmit} noValidate>
          <label
            htmlFor="belanja-query-input"
            className="block text-sm font-semibold text-[#0F172A]"
          >
            Tulis kebutuhan belanjamu dalam bahasa sehari-hari
          </label>
          <p id="belanja-query-hint" className="mt-1 text-xs text-[#475569]">
            Sebutkan jenis produk, batas harga, dan syarat wajib atau bahan yang ingin dihindari.
          </p>

          <div className="mt-2.5">
            <textarea
              id="belanja-query-input"
              name="query"
              rows={3}
              maxLength={300}
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              aria-describedby="belanja-query-hint"
              aria-invalid={Boolean(validationError && mode === "natural_search")}
              placeholder='Contoh: "pelembap kulit berminyak di bawah 120rb tanpa parfum"'
              className="w-full resize-none rounded-lg border border-[#64748B] bg-[#FFFFFF] px-3.5 py-3 text-base text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0F766E] disabled:bg-[#F8FAFC]"
              disabled={isLoading}
            />
          </div>

          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs tabular-nums text-[#475569]">
              Tekan Enter untuk mencari ({query.length}/300 karakter)
            </span>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#115E59] active:bg-[#0B4F4A] disabled:opacity-60"
            >
              <SearchIcon className="h-4 w-4 shrink-0" />
              <span>{isLoading ? "Sedang Menganalisis..." : "Cari Rekomendasi"}</span>
            </button>
          </div>
        </form>

        <div className="mt-5 border-t border-[#E2E8F0] pt-4">
          <p className="text-xs font-semibold text-[#475569]">Contoh pencarian cepat:</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {EXAMPLE_QUERIES.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={isLoading}
                onClick={() => {
                  onQueryChange(sample);
                  onSubmitSearch(sample);
                }}
                className="min-h-[44px] rounded-md border border-[#CBD5E1] bg-[#FAFAFA] px-3 py-2 text-left text-xs font-medium text-[#0F172A] transition-colors hover:border-[#0F766E] hover:bg-[#F0FDFA] active:bg-[#CCFBF1] disabled:opacity-60"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tab Panel 2: Paste Link Comparator */}
      <div
        id="panel-link-compare"
        role="tabpanel"
        aria-labelledby="tab-link-compare"
        hidden={mode !== "link_compare"}
        className="mt-5"
      >
        <form onSubmit={handleLinksFormSubmit} noValidate>
          <p className="text-sm font-semibold text-[#0F172A]">
            Tempel 2 sampai 3 tautan produk untuk dibandingkan langsung
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Mendukung tautan HTTPS dari Shopee, Tokopedia, TikTok Shop, dan Blibli.
          </p>

          <div className="mt-3 space-y-3">
            {visibleUrls.map((urlValue, idx) => (
              <div key={idx}>
                <label
                  htmlFor={`compare-url-${idx + 1}`}
                  className="block text-xs font-semibold text-[#334155]"
                >
                  Tautan produk {idx + 1} {idx < 2 ? "(wajib)" : "(opsional)"}
                </label>
                <input
                  id={`compare-url-${idx + 1}`}
                  name={`url-${idx + 1}`}
                  type="url"
                  inputMode="url"
                  value={urlValue}
                  onChange={(e) => updateUrlAt(idx, e.target.value)}
                  aria-invalid={invalidUrlIndex === idx}
                  placeholder={
                    idx === 0
                      ? "https://shopee.co.id/..."
                      : idx === 1
                        ? "https://www.tokopedia.com/..."
                        : "https://shop.tiktok.com/..."
                  }
                  disabled={isLoading}
                  className={`mt-1 min-h-[44px] w-full rounded-lg border bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0F766E] disabled:bg-[#F8FAFC] ${
                    invalidUrlIndex === idx ? "border-[#B45309]" : "border-[#64748B]"
                  }`}
                />
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              disabled={isLoading}
              onClick={toggleThirdUrl}
              className="min-h-[44px] self-start rounded-md px-2 text-sm font-semibold text-[#0F766E] hover:bg-[#F0FDFA] hover:underline disabled:opacity-60"
            >
              {visibleCount === 2 ? "+ Tambah tautan ke-3" : "Hapus tautan ke-3"}
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#115E59] active:bg-[#0B4F4A] disabled:opacity-60"
            >
              <LinkIcon className="h-4 w-4 shrink-0" />
              <span>{isLoading ? "Sedang Membandingkan..." : "Bandingkan Produk"}</span>
            </button>
          </div>
        </form>

        <div className="mt-5 border-t border-[#E2E8F0] pt-4">
          <p className="text-xs font-semibold text-[#475569]">Coba dengan set tautan contoh:</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {EXAMPLE_LINK_SETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={isLoading}
                onClick={() => applyExampleLinks(preset.urls)}
                className="min-h-[44px] rounded-md border border-[#CBD5E1] bg-[#FAFAFA] px-3 py-2 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#0F766E] hover:bg-[#F0FDFA] active:bg-[#CCFBF1] disabled:opacity-60"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Accessible Validation Error Message (never color-only) */}
      {validationError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#B45309] bg-[#FEF3C7] p-3.5 text-sm text-[#92400E]"
        >
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
          <p className="font-medium">{validationError}</p>
        </div>
      )}

      {/* Progressive Disclosure Loading State (R-27 + design.md Section 5) */}
      {isLoading && (
        <div
          aria-live="polite"
          aria-atomic="true"
          className="mt-5 rounded-lg border border-[#CBD5E1] bg-[#FAFAFA] p-4"
        >
          <p className="text-xs font-semibold text-[#0F766E]">Status proses analisis</p>
          <ol className="mt-3 space-y-2.5">
            {steps.map((label, idx) => {
              const done = idx < progressStep;
              const active = idx === progressStep;
              return (
                <li
                  key={label}
                  className={`flex items-center gap-2.5 text-sm ${
                    active
                      ? "font-semibold text-[#0F172A]"
                      : done
                        ? "text-[#0F766E]"
                        : "text-[#475569]"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded text-xs font-bold tabular-nums ${
                      done
                        ? "bg-[#0F766E] text-[#FFFFFF]"
                        : active
                          ? "border-2 border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]"
                          : "border border-[#CBD5E1] bg-[#FFFFFF] text-[#475569]"
                    }`}
                  >
                    {done ? <CheckIcon className="h-3.5 w-3.5" /> : idx + 1}
                  </span>
                  <span>{label}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
