"use client";

import { useEffect, useRef } from "react";
import type { SearchHistoryItem } from "@/lib/types";
import { CloseIcon, HistoryIcon } from "./Icons";

interface HistoryDrawerProps {
  open: boolean;
  items: SearchHistoryItem[];
  onClose: () => void;
  onSelect: (item: SearchHistoryItem) => void;
  onClearAll: () => void;
}

export function HistoryDrawer({
  open,
  items,
  onClose,
  onSelect,
  onClearAll,
}: HistoryDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="riwayat-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col bg-[#FFFFFF] shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <div className="flex items-center gap-2">
            <HistoryIcon className="h-5 w-5 text-[#0F766E]" />
            <h2 id="riwayat-drawer-title" className="font-display text-base font-bold text-[#0F172A]">
              Riwayat Pencarian
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup panel riwayat pencarian"
            className="flex h-11 w-11 items-center justify-center rounded-md text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFAFA] p-5">
              <p className="font-display text-sm font-bold text-[#0F172A]">
                Belum ada riwayat di perangkat ini
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                Setiap pencarian atau perbandingan tautan yang kamu jalankan akan otomatis
                tersimpan secara lokal di browser agar mudah dibuka ulang.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li key={item.sessionId}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(item);
                      onClose();
                    }}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] p-4 text-left transition-colors hover:border-[#0F766E] hover:bg-[#F0FDFA]"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
                      <span className="font-semibold text-[#0F766E]">
                        {item.mode === "link_compare" ? "Bandingkan Link" : "Cari Kebutuhan"}
                      </span>
                      <time dateTime={item.createdAt} className="tabular-nums">
                        {new Date(item.createdAt).toLocaleTimeString("id-ID", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </time>
                    </div>
                    <p className="mt-1.5 font-display text-sm font-bold text-[#0F172A]">
                      {item.query}
                    </p>
                    {item.winnerNames.length > 0 && (
                      <p className="mt-1 text-xs text-[#475569]">
                        Pemenang: {item.winnerNames.join(", ")}
                      </p>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#E2E8F0] px-5 py-4">
            <button
              type="button"
              onClick={onClearAll}
              className="min-h-[44px] w-full rounded-lg border border-[#64748B] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Hapus Semua Riwayat Lokal
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface TransparencyDialogProps {
  open: boolean;
  onClose: () => void;
}

export function TransparencyDialog({ open, onClose }: TransparencyDialogProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transparansi-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl bg-[#FFFFFF] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <h2 id="transparansi-title" className="font-display text-lg font-bold text-[#0F172A]">
            Transparansi Afiliasi & Privasi
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog transparansi"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[#334155] hover:bg-[#F1F5F9]"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm leading-relaxed text-[#334155]">
          <div>
            <h3 className="font-display font-bold text-[#0F172A]">Tautan Afiliasi</h3>
            <p className="mt-1">
              Saat kamu mengklik tombol &ldquo;Cek di Shopee / Tokopedia / TikTok Shop / Blibli&rdquo;,
              BelanjaAI mencatat statistik klik anonim sebelum mengalihkan ke halaman marketplace.
              Jika terjadi transaksi, BelanjaAI dapat menerima komisi afiliasi dari marketplace tanpa
              menambah harga yang kamu bayar.
            </p>
          </div>
          <div>
            <h3 className="font-display font-bold text-[#0F172A]">Keamanan Pembanding Tautan</h3>
            <p className="mt-1">
              Fitur Bandingkan Link hanya menerima tautan HTTPS dari domain resmi Shopee, Tokopedia,
              TikTok Shop, dan Blibli untuk mencegah permintaan ke alamat tidak dikenal.
            </p>
          </div>
          <div>
            <h3 className="font-display font-bold text-[#0F172A]">Penyimpanan Data</h3>
            <p className="mt-1">
              Riwayat pencarian disimpan secara lokal di browser milikmu (`localStorage`) dan bisa
              dihapus kapan saja dari panel Riwayat. BelanjaAI tidak meminta data kartu pembayaran
              atau login marketplace.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-[#E2E8F0] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg bg-[#0F766E] px-5 py-2 text-sm font-semibold text-[#FFFFFF] hover:bg-[#115E59]"
          >
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}
