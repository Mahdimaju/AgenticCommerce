"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertIcon, CheckIcon } from "./Icons";

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return reduced;
}

interface ParallaxLayerProps {
  /** Pixel shift range across the viewport; positive moves slower (depth), negative counter-scrolls. */
  speed: number;
  className?: string;
  children: ReactNode;
}

export function ParallaxLayer({ speed, className = "", children }: ParallaxLayerProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion) {
      el.style.transform = "translate3d(0, 0, 0)";
      return;
    }

    let rafId = 0;

    const update = () => {
      rafId = 0;
      if (window.innerWidth < 1024) {
        el.style.transform = "translate3d(0, 0, 0)";
        return;
      }
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight || 1;
      // Normalized position: -1 (above viewport) through 0 (centered) to +1 (below viewport)
      const centerRatio = (rect.top + rect.height * 0.5 - viewportH * 0.5) / viewportH;
      const clamped = Math.max(-1.2, Math.min(1.2, centerRatio));
      const offsetY = Math.round(clamped * speed * 10) / 10;
      el.style.transform = `translate3d(0, ${offsetY}px, 0)`;
    };

    const schedule = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [speed, reducedMotion]);

  return (
    <div ref={ref} className={`parallax-layer ${className}`}>
      {children}
    </div>
  );
}

interface PipelineStage {
  index: string;
  title: string;
  summary: string;
  detail: string;
}

const PIPELINE_STAGES: PipelineStage[] = [
  {
    index: "01",
    title: "Urai kalimat bebas jadi kriteria terstruktur",
    summary:
      "Kamu tidak perlu menyusun filter rumit satu per satu. Tulis kebutuhan sehari-hari, lalu parser memisahkan kategori, batas harga Rupiah, kandungan wajib, dan bahan yang harus dihindari.",
    detail:
      "Contoh: kalimat 'pelembap kulit berminyak di bawah 120rb tanpa parfum' otomatis dibaca sebagai batas harga Rp120.000 dengan pengecualian parfum.",
  },
  {
    index: "02",
    title: "Saring kandidat dan hitung harga per satuan",
    summary:
      "Harga label di marketplace sering menipu karena ukuran kemasan berbeda. BelanjaAI menyaring katalog terkurasi berdasarkan batas harga keras, lalu menghitung biaya riil per ml, gram, atau GB RAM.",
    detail:
      "Kemasan 30g seharga Rp118.000 berarti Rp3.933/gram, sedangkan 55g seharga Rp52.000 hanya Rp945/gram. Perbedaan ini langsung terlihat sebelum checkout.",
  },
  {
    index: "03",
    title: "Kurasi 3 pemenang beserta keluhan berulang",
    summary:
      "Alih-alih membuang waktu membaca 400 ulasan, BelanjaAI memilih paling banyak 3 kandidat (Paling Sesuai, Paling Hemat, Alternatif Terbaik) dan merangkum keluhan nyata pembeli dalam kotak peringatan.",
    detail:
      "Setiap tautan beli mengarah ke domain resmi Shopee, Tokopedia, TikTok Shop, atau Blibli agar kamu tetap memegang kendali penuh saat checkout.",
  },
];

interface PinnedPipelineShowcaseProps {
  onTryExample: (query: string) => void;
}

export function PinnedPipelineShowcase({ onTryExample }: PinnedPipelineShowcaseProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stepRefs = useRef<Array<HTMLElement | null>>([]);
  const [activeStep, setActiveStep] = useState(0);
  const [scrollDepth, setScrollDepth] = useState(0);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    let rafId = 0;

    const onScroll = () => {
      rafId = 0;
      if (window.innerWidth < 1024) return;

      const rect = section.getBoundingClientRect();
      const totalScrollable = Math.max(1, rect.height - window.innerHeight);
      const progress = Math.max(0, Math.min(1, -rect.top / totalScrollable));
      if (!reducedMotion) {
        setScrollDepth(progress);
      }

      // Determine active stage from whichever chapter center is closest to the upper-mid viewport
      const anchorY = window.innerHeight * 0.42;
      let closestIdx = 0;
      let closestDist = Number.POSITIVE_INFINITY;
      stepRefs.current.forEach((node, idx) => {
        if (!node) return;
        const r = node.getBoundingClientRect();
        const dist = Math.abs(r.top + r.height * 0.35 - anchorY);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = idx;
        }
      });
      setActiveStep(closestIdx);
    };

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(onScroll);
    };

    onScroll();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const parallaxOffset = reducedMotion ? 0 : Math.round((scrollDepth - 0.5) * -28);

  return (
    <section
      id="cara-kerja"
      ref={sectionRef}
      aria-labelledby="cara-kerja-heading"
      className="border-t border-[#E2E8F0] bg-[#FFFFFF] py-16 md:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#0F766E]">Alur Kerja Transparan</p>
          <h2 id="cara-kerja-heading" className="section-headline mt-2 font-bold text-[#0F172A]">
            Bagaimana BelanjaAI memangkas riset belanja dari 1 jam menjadi 30 detik
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#475569]">
            Proses dibagi menjadi tiga tahap terpisah agar setiap rekomendasi punya alasan jelas,
            bukan daftar acak produk termurah.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Pinned Visual Stage (sticky on desktop, interactive stepped card on mobile/tablet) */}
          <div className="lg:col-span-6">
            <div className="lg:sticky lg:top-24">
              <div className="rounded-xl border border-[#CBD5E1] bg-[#FAFAFA] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                  <span className="font-display text-sm font-bold text-[#0F172A]">
                    Pratinjau Pipeline Tahap {PIPELINE_STAGES[activeStep].index}
                  </span>
                  <div className="flex items-center gap-1.5" role="group" aria-label="Pilih tahap alur kerja">
                    {PIPELINE_STAGES.map((stage, idx) => {
                      const isActive = idx === activeStep;
                      return (
                        <button
                          key={stage.index}
                          type="button"
                          onClick={() => setActiveStep(idx)}
                          aria-pressed={isActive}
                          className={`min-h-[44px] min-w-[44px] rounded-md px-3 text-xs font-bold tabular-nums transition-colors ${
                            isActive
                              ? "bg-[#0F766E] text-[#FFFFFF]"
                              : "border border-[#64748B] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F0FDFA]"
                          }`}
                        >
                          {stage.index}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Depth-layered pinned visual content */}
                <div
                  className="mt-5 min-h-[290px] transition-transform duration-300 ease-out"
                  style={{ transform: `translate3d(0, ${parallaxOffset * 0.25}px, 0)` }}
                >
                  {activeStep === 0 && (
                    <div className="space-y-4">
                      <div className="rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] p-4">
                        <p className="text-xs font-semibold text-[#475569]">Masukan Pengguna</p>
                        <p className="mt-1 font-display text-base font-semibold text-[#0F172A]">
                          &ldquo;pelembap kulit berminyak di bawah 120rb tanpa parfum&rdquo;
                        </p>
                      </div>
                      <div
                        className="rounded-lg border border-[#0F766E] bg-[#F0FDFA] p-4 transition-transform duration-300"
                        style={{ transform: `translate3d(0, ${parallaxOffset * 0.35}px, 0)` }}
                      >
                        <p className="text-xs font-semibold text-[#0F766E]">
                          Hasil Parser Kriteria (JSON Terstruktur)
                        </p>
                        <dl className="mt-3 grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-2">
                          <div className="rounded bg-[#FFFFFF] px-3 py-2 border border-[#CBD5E1]">
                            <dt className="text-xs text-[#475569]">Kategori</dt>
                            <dd className="font-semibold text-[#0F172A]">moisturizer</dd>
                          </div>
                          <div className="rounded bg-[#FFFFFF] px-3 py-2 border border-[#CBD5E1]">
                            <dt className="text-xs text-[#475569]">Batas Harga</dt>
                            <dd className="font-semibold tabular-nums text-[#0F172A]">
                              Maks. Rp120.000
                            </dd>
                          </div>
                          <div className="rounded bg-[#FFFFFF] px-3 py-2 border border-[#CBD5E1]">
                            <dt className="text-xs text-[#475569]">Wajib Ada</dt>
                            <dd className="font-semibold text-[#0F172A]">kulit berminyak</dd>
                          </div>
                          <div className="rounded bg-[#FFFFFF] px-3 py-2 border border-[#CBD5E1]">
                            <dt className="text-xs text-[#475569]">Dihindari</dt>
                            <dd className="font-semibold text-[#92400E]">tanpa parfum</dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  )}

                  {activeStep === 1 && (
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-[#475569]">
                        Perbandingan Biaya per Satuan (Sampel Moisturizer &le; Rp120.000)
                      </p>
                      {[
                        {
                          name: "The Originote Hyalucera 50ml",
                          total: "Rp44.000",
                          unit: "Rp880 / ml",
                          widthPct: "26%",
                          tag: "Paling Hemat",
                          barColor: "bg-[#15803D]",
                        },
                        {
                          name: "Glad2Glow Centella 55g",
                          total: "Rp52.000",
                          unit: "Rp945 / gram",
                          widthPct: "30%",
                          tag: "Isi Terbesar",
                          barColor: "bg-[#0F766E]",
                        },
                        {
                          name: "Skintific 5X Ceramide 30g",
                          total: "Rp118.000",
                          unit: "Rp3.933 / gram",
                          widthPct: "88%",
                          tag: "Fokus Barrier",
                          barColor: "bg-[#334155]",
                        },
                      ].map((row) => (
                        <div
                          key={row.name}
                          className="rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] p-3.5"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-sm font-semibold text-[#0F172A]">{row.name}</span>
                            <span className="font-display text-sm font-bold tabular-nums text-[#0F172A]">
                              {row.unit}
                            </span>
                          </div>
                          <div className="mt-2 h-2 w-full rounded bg-[#E2E8F0]">
                            <div
                              className={`h-2 rounded ${row.barColor}`}
                              style={{ width: row.widthPct }}
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-xs text-[#475569]">
                            <span>Total {row.total}</span>
                            <span className="font-medium text-[#0F172A]">{row.tag}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeStep === 2 && (
                    <div className="space-y-4">
                      <div className="rounded-lg border border-[#0F766E] bg-[#FFFFFF] p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-[#0F766E] px-2.5 py-1 text-xs font-semibold text-[#FFFFFF]">
                            Paling Sesuai
                          </span>
                          <span className="text-xs font-semibold tabular-nums text-[#475569]">
                            4/4 kriteria cocok
                          </span>
                        </div>
                        <p className="mt-2.5 font-display text-base font-bold text-[#0F172A]">
                          Skintific 5X Ceramide Barrier Moisture Gel
                        </p>
                        <ul className="mt-2 space-y-1.5 text-sm text-[#334155]">
                          <li className="flex items-start gap-2">
                            <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                            <span>Tekstur gel dingin cepat meresap tanpa kilap berlebih.</span>
                          </li>
                        </ul>
                      </div>
                      <div className="rounded-lg border border-[#B45309] bg-[#FEF3C7] p-4">
                        <div className="flex items-center gap-2 text-sm font-bold text-[#92400E]">
                          <AlertIcon className="h-4 w-4 shrink-0 text-[#B45309]" />
                          <span>Yang Perlu Diperhatikan</span>
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#92400E]">
                          Kemasan jar 30g cepat habis dalam 3 sampai 4 minggu jika dipakai rutin
                          pagi dan malam. Pastikan belanja dari Official Store.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Scroll progress indicator bar on desktop */}
                <div className="mt-5 flex items-center justify-between gap-4 border-t border-[#E2E8F0] pt-4">
                  <div className="h-1.5 flex-1 rounded bg-[#E2E8F0]" aria-hidden="true">
                    <div
                      className="h-1.5 rounded bg-[#0F766E] transition-all duration-200"
                      style={{ width: `${((activeStep + 1) / PIPELINE_STAGES.length) * 100}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onTryExample("pelembap kulit berminyak di bawah 120rb tanpa parfum")
                    }
                    className="min-h-[44px] rounded-md px-3 text-sm font-semibold text-[#0F766E] hover:bg-[#F0FDFA] hover:underline"
                  >
                    Uji contoh ini
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right-hand scrollable editorial chapters that drive the pinned parallax stage */}
          <div className="space-y-6 lg:col-span-6 lg:space-y-28 lg:py-10">
            {PIPELINE_STAGES.map((stage, idx) => {
              const isCurrent = idx === activeStep;
              return (
                <article
                  key={stage.index}
                  ref={(el) => {
                    stepRefs.current[idx] = el;
                  }}
                  className={`rounded-xl border p-6 transition-colors lg:min-h-[360px] lg:p-8 ${
                    isCurrent
                      ? "border-[#0F766E] bg-[#F0FDFA]/50"
                      : "border-[#E2E8F0] bg-[#FFFFFF]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-display text-sm font-bold tabular-nums ${
                        isCurrent ? "text-[#0F766E]" : "text-[#475569]"
                      }`}
                    >
                      Tahap {stage.index}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveStep(idx)}
                      className="min-h-[44px] rounded-md px-3 text-xs font-semibold text-[#0F766E] hover:bg-[#F0FDFA] lg:hidden"
                    >
                      Lihat pratinjau
                    </button>
                  </div>
                  <h3 className="mt-3 font-display text-xl font-bold text-[#0F172A]">
                    {stage.title}
                  </h3>
                  <p className="mt-3 text-base leading-relaxed text-[#334155]">{stage.summary}</p>
                  <p className="mt-4 border-t border-[#E2E8F0] pt-4 text-sm leading-relaxed text-[#475569]">
                    {stage.detail}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
