import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const plusJakartaSans = localFont({
  src: "./fonts/PlusJakartaSans-Variable.woff2",
  variable: "--font-jakarta",
  weight: "400 800",
  display: "swap",
});

const inter = localFont({
  src: "./fonts/Inter-Variable.woff2",
  variable: "--font-inter",
  weight: "400 700",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BelanjaAI | Asisten Riset & Pembanding Produk Indonesia",
  description:
    "Temukan dan bandingkan produk skincare serta gadget di Shopee, Tokopedia, TikTok Shop, dan Blibli berdasarkan kecocokan kriteria, harga per unit, dan ringkasan keluhan pembeli.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#FAFAFA] text-[#0F172A] font-sans selection:bg-[#CCFBF1] selection:text-[#0F172A]">
        {children}
      </body>
    </html>
  );
}
