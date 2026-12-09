# Product Requirements Document (PRD)
## Nama Proyek: BelanjaAI (Web Asisten Belanja & Pembanding Produk Berbasis AI)
**Versi:** 1.0 (MVP)  
**Target Pasar:** Indonesia (Niche-First: Skincare / Gadget & Elektronik)  
**Tanggal:** Desember 2026  

---

## 1. Ringkasan Eksekutif & Visi Produk
**BelanjaAI** adalah aplikasi web *Agentic Commerce* yang membantu konsumen Indonesia menemukan, membandingkan, dan memvalidasi produk sebelum membeli dalam hitungan detik. Alih-alih menyaring ratusan hasil pencarian secara manual, pengguna cukup menuliskan kebutuhan dalam bahasa alami atau menempelkan tautan produk yang sedang diincar.

**Visi Produk:** Menjadi asisten riset belanja paling transparan di Indonesia yang memangkas waktu riset dari 1 jam menjadi 30 detik, dengan fokus pada kecocokan kebutuhan, harga total riil, dan ringkasan ulasan jujur.

---

## 2. Latar Belakang & Peluang (Data-Driven)
* **84% pengguna AI di Indonesia** bersedia menggunakan agen AI untuk mencari harga terbaik dan membantu keputusan belanja (*e-Conomy SEA 2026*).
* **69% konsumen** memakai AI khusus untuk membandingkan opsi produk.
* **>90% pembeli** tetap mengecek ulasan sebelum *checkout* karena rendahnya kepercayaan terhadap klaim penjual.
* **Celah Pasar:** Situs pembanding harga lama hanya menampilkan daftar harga termurah tanpa konteks kebutuhan. Pendekatan *Niche-First* + *Paste Link Comparator* memungkinkan tim kecil/solo developer meluncurkan produk bernilai tinggi tanpa perlu melakukan *crawling* massal yang rentan diblokir.

---

## 3. Target Pengguna & Persona

### Persona A: Pembeli Cermat (Primary)
* **Profil:** Usia 20–35 tahun, pekerja/mahasiswa, aktif berbelanja di marketplace (Shopee, Tokopedia, TikTok Shop).
* **Masalah:** Sering bingung memilih produk dengan spesifikasi/kandungan mirip, lelah membaca ratusan ulasan, dan sering terjebak biaya tambahan (ongkir/biaya layanan).
* **Kebutuhan:** Rekomendasi cepat (maksimal 3 opsi terbaik) dengan alasan yang masuk akal dan jujur.

### Persona B: Pemburu Diskon & Pembanding Tautan (Secondary)
* **Profil:** Sudah memiliki 2–4 kandidat produk di keranjang marketplace, tetapi ragu mana yang paling *worth it*.
* **Kebutuhan:** Fitur tempel tautan (*paste link*) untuk langsung melihat tabel perbandingan spesifikasi, harga per unit/gram, dan daftar keluhan pembeli.

---

## 4. Ruang Lingkup MVP (Scope)

### In-Scope (Fase 1 - MVP)
1. **Pencarian Bahasa Alami (*Natural Language Shopping*):** Input kebutuhan bebas (misal: *"pelembap kulit berminyak di bawah 120rb tanpa parfum"*).
2. **Pembanding Tautan (*Paste Link Comparator*):** Menempel 2–3 URL produk untuk dibandingkan secara otomatis oleh AI.
3. **Kurasi 3 Rekomendasi Pemenang:** Menampilkan maksimal 3 kartu produk (*Paling Hemat*, *Paling Sesuai*, *Alternatif Terbaik*) lengkap dengan alasan dan risiko.
4. **Ringkasan Ulasan & Deteksi Keluhan:** Ekstraksi poin positif dan keluhan berulang dari data ulasan.
5. **Tautan Beli Afiliasi (*Affiliate Redirect*):** Tombol beli yang mengarah ke toko resmi/marketplace dengan pelacakan klik (*click tracking*).
6. **Percakapan Lanjutan (*Follow-up Refinement*):** Pengguna bisa mempersempit hasil (*"cari yang ukurannya lebih besar"*).

### Out-of-Scope (Fase Berikutnya)
* *Autonomous Checkout* (pembayaran langsung di dalam web).
* Pencarian multimodal via unggah video.
* Integrasi *price drop alert* otomatis via WhatsApp Bot (masuk Fase 2).

---

## 5. Alur Pengguna (User Flow)

1. **Landing Page:** Pengguna disambut kotak pencarian besar (mirip *search engine* / *chat*) dengan 2 tab mode: **Cari Berdasarkan Kebutuhan** dan **Bandingkan Tautan**.
2. **Input:** Pengguna mengetik kebutuhan atau menempel 2–3 tautan produk.
3. **Proses Agen AI:**
   * Sistem menampilkan status progres transparan (*"Memahami kriteria..."* -> *"Mencari kandidat produk..."* -> *"Membandingkan spesifikasi & ulasan..."*).
4. **Halaman Hasil:**
   * Menampilkan ringkasan jawaban AI.
   * Menampilkan 3 kartu produk rekomendasi + tabel perbandingan ringkas.
   * Menampilkan kotak **"Yang Perlu Diperhatikan"** (keluhan umum pembeli).
5. **Konversi:** Pengguna mengklik tombol **"Cek di Toko"** -> diarahkan ke URL afiliasi -> sistem mencatat event klik untuk analitik.

---

## 6. Spesifikasi Fungsional Detail

| ID | Fitur | Deskripsi Teknis & Perilaku |
| :--- | :--- | :--- |
| **F-01** | **Query Parser (AI)** | Mengubah teks bebas pengguna menjadi JSON terstruktur (`category`, `max_price`, `must_have_specs`, `exclude_specs`). |
| **F-02** | **Hybrid Product Search** | Mencari kandidat produk dari database internal (hasil sinkronisasi *affiliate feed* / katalog terkurasi) menggunakan kombinasi *SQL filtering* dan *Vector Search*. |
| **F-03** | **Comparison Engine** | Mengirim 3–5 kandidat teratas ke LLM untuk menghasilkan skor kecocokan, tabel perbandingan, kelebihan, dan kekurangan dalam format *Structured Output (JSON)*. |
| **F-04** | **Link Extractor** | Mengambil metadata dasar (judul, harga, deskripsi, gambar) dari tautan produk yang ditempel pengguna untuk dibandingkan secara instan. |
| **F-05** | **Affiliate Link Wrapper** | Mengubah tautan produk menjadi tautan afiliasi dinamis dan mencatat `click_id`, `product_id`, dan `timestamp` sebelum *redirect*. |

---

## 7. Arsitektur Teknis & Rekomendasi Tech Stack

Untuk kecepatan pengembangan (MVP dalam 4–6 minggu) dan biaya operasional rendah:

* **Frontend & Full-Stack Framework:** Next.js (App Router) + TypeScript + Tailwind CSS.
* **UI Components:** shadcn/ui (untuk tampilan bersih, responsif, dan cepat).
* **Database & Auth:** Supabase (PostgreSQL + ekstensi `pgvector` untuk pencarian semantik produk).
* **AI & Orchestration:** Vercel AI SDK + Gemini API (menggunakan *Structured Outputs* agar hasil perbandingan konsisten dan cepat dirender ke komponen UI).
* **Caching & Rate Limiting:** Upstash Redis (menyimpan hasil pencarian populer agar menghemat biaya token LLM).
* **Hosting & Deployment:** Vercel.

---

## 8. Skema Database (High-Level)

### 1. `products` (Katalog Produk Terkurasi / Feed Afiliasi)
* `id` (UUID, PK)
* `name` (TEXT)
* `brand` (TEXT)
* `category` (TEXT)
* `price` (INTEGER)
* `specs` (JSONB) — *misal: kandungan bahan, RAM, berat, dll.*
* `review_summary` (JSONB) — *pros, cons, common_complaints*
* `affiliate_url` (TEXT)
* `marketplace` (TEXT) — *Shopee, Tokopedia, TikTok*
* `embedding` (VECTOR) — *untuk pencarian semantik*
* `updated_at` (TIMESTAMP)

### 2. `search_sessions` (Riwayat Pencarian & Percakapan)
* `id` (UUID, PK)
* `user_id` (UUID, Nullable)
* `raw_query` (TEXT)
* `parsed_criteria` (JSONB)
* `recommended_product_ids` (UUID[])
* `ai_response` (JSONB)
* `created_at` (TIMESTAMP)

### 3. `affiliate_clicks` (Pelacakan Monetisasi)
* `id` (UUID, PK)
* `session_id` (UUID, FK)
* `product_id` (UUID, FK)
* `marketplace` (TEXT)
* `clicked_at` (TIMESTAMP)

---

## 9. Strategi Monetisasi & Metrik Keberhasilan (KPI)

### Model Monetisasi
1. **Komisi Afiliasi (Utama):** Pendapatan per transaksi dari tautan rekomendasi ke marketplace.
2. **Sponsored Comparison Slot (Fase 2):** Slot berlabel *"Sponsor"* untuk brand lokal yang relevan dengan pencarian, dengan tetap menampilkan spesifikasi secara objektif.
3. **Freemium / Kredit Pro (Fase 3):** Pelacakan penurunan harga (*price drop alert*) via WhatsApp dan perbandingan mendalam tanpa batas.

### KPI Utama (3 Bulan Pertama)
* **Click-Through Rate (CTR) ke Tautan Beli:** Target $\ge 25\%$ dari total sesi pencarian.
* **Waktu Respons AI (*Time to First Recommendation*):** Target $< 5$ detik.
* **Tingkat Pencarian Ulang (*Repeat Users*):** Target $\ge 20\%$ pengguna kembali dalam 30 hari.

---

## 10. Roadmap Pengembangan

* **Minggu 1–2 (Fondasi & Data):** Setup Next.js + Supabase, pilih 1 niche utama (misal: *Skincare* atau *Laptop*), dan isi database awal dengan 200–500 produk populer beserta *affiliate link*.
* **Minggu 3–4 (Core AI & UI):** Bangun *Query Parser*, *Hybrid Search*, tampilan 3 kartu rekomendasi, dan fitur *Paste Link Comparator*.
* **Minggu 5 (Testing & Optimasi):** Implementasi *caching* Redis, *click tracking*, dan uji coba ke 20–30 pengguna awal untuk mengecek akurasi rekomendasi.
* **Minggu 6 (Soft Launch):** Peluncuran publik lewat konten pendek (TikTok/Reels) yang mendemonstrasikan kecepatan membandingkan produk secara langsung.