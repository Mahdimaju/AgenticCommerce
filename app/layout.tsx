import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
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
