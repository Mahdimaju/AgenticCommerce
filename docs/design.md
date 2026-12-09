# System & UI/UX Design Document (design.md)

## Proyek: BelanjaAI (Web Asisten Belanja AI - Agentic Commerce)
**Referensi:** `prd.md` (Versi 1.0 MVP)  
**Tech Stack:** Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Supabase (`pgvector`), Vercel AI SDK (Gemini API), Upstash Redis.

---

## 1. Arsitektur Sistem (High-Level Architecture)

Arsitektur dirancang **serverless-first** agar biaya awal mendekati nol, cepat di-deploy, dan mudah diskalakan saat trafik melonjak.

```text
[User Browser / Mobile Web]
       │
       ▼
[Next.js Frontend (App Router + Tailwind + shadcn/ui)]
       │
       ├──► (Mode 1: Cari Kebutuhan) ──► POST /api/search
       ├──► (Mode 2: Bandingkan Link) ─► POST /api/compare-links
       └──► (Klik Beli) ───────────────► GET  /api/go/[productId]
       │
       ▼
[Next.js API / Orchestration Layer]
       ├──► [Upstash Redis] (Cek cache hasil pencarian & Rate Limit)
       ├──► [Gemini API via Vercel AI SDK] (Query Parser & Comparison Engine)
       └──► [Supabase PostgreSQL + pgvector] (Hybrid Search & Click Analytics)
```

---

## 2. Desain Alur Agen AI (*AI Agent Pipeline*)

Agar respons cepat ($< 5$ detik) dan hemat token, proses AI dibagi menjadi **3 tahap terpisah** menggunakan *Structured Output* (Zod Schema):

### Tahap 1: Query Parser (`parseUserQuery`)
* **Input:** Teks bebas pengguna (misal: *"pelembap kulit berminyak bawah 120rb tanpa parfum"*).
* **Model:** Model cepat & hemat (misal: `gemini-2.5-flash`).
* **Output (JSON):**
  ```json
  {
    "category": "moisturizer",
    "max_price": 120000,
    "must_have": ["oil control", "non-comedogenic"],
    "exclude": ["fragrance", "parfum"],
    "semantic_query": "pelembap ringan untuk kulit berminyak tanpa pewangi"
  }
  ```

### Tahap 2: Hybrid Product Retrieval (Tanpa LLM)
* Mengubah `semantic_query` menjadi *vector embedding*.
* Menjalankan query ke Supabase: filter keras (`price <= max_price`, `category = 'moisturizer'`) dikombinasikan dengan *cosine similarity* pada kolom `embedding`.
* Mengambil **5–8 kandidat produk terbaik**.

### Tahap 3: Comparison & Reasoning Engine (`generateComparison`)
* **Input:** Kriteria pengguna + data 5–8 kandidat produk (harga, spesifikasi, ringkasan ulasan).
* **Output (JSON Terstruktur + Streaming):**
  * Memilih **maksimal 3 pemenang** dengan label otomatis: `Paling Sesuai`, `Paling Hemat`, dan `Alternatif Terbaik`.
  * Menghasilkan alasan singkat (maksimal 2 kalimat per produk), tabel perbandingan 4–5 parameter kunci, dan bagian **"Yang Perlu Diperhatikan"** (risiko/keluhan umum).

---

## 3. Desain Database (Supabase PostgreSQL + pgvector)

Berikut rancangan skema SQL untuk diimplementasikan langsung di Supabase:

```sql
-- Aktifkan ekstensi pgvector untuk pencarian semantik
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Tabel Produk (Katalog Terkurasi / Feed Afiliasi)
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    category TEXT NOT NULL,
    price INTEGER NOT NULL,
    unit_size TEXT, -- misal: "50ml", "16GB/512GB"
    image_url TEXT,
    marketplace TEXT NOT NULL, -- 'shopee', 'tokopedia', 'tiktok'
    affiliate_url TEXT NOT NULL,
    specs JSONB DEFAULT '{}'::jsonb,
    review_summary JSONB DEFAULT '{}'::jsonb, -- { "rating": 4.8, "pros": [], "cons": [] }
    embedding VECTOR(768),
    is_active BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index untuk mempercepat filter kategori, harga, dan pencarian vektor
CREATE INDEX idx_products_category_price ON products (category, price);
CREATE INDEX idx_products_embedding ON products USING ivfflat (embedding vector_cosine_ops);

-- 2. Tabel Sesi Pencarian
CREATE TABLE search_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mode TEXT NOT NULL, -- 'natural_search' atau 'link_compare'
    raw_query TEXT NOT NULL,
    parsed_criteria JSONB,
    ai_response JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabel Pelacakan Klik Afiliasi (Monetisasi)
CREATE TABLE affiliate_clicks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES search_sessions(id) ON DELETE SET NULL,
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    marketplace TEXT NOT NULL,
    user_agent TEXT,
    clicked_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 4. Desain API & Endpoints

| Endpoint | Method | Fungsi Utama |
| :--- | :--- | :--- |
| `/api/search` | `POST` | Menerima `{ query, history? }`, menjalankan pipeline AI, menyimpan sesi, dan mengembalikan stream JSON 3 rekomendasi. |
| `/api/compare-links` | `POST` | Menerima `{ urls: string[] }` (2–3 tautan), mengekstrak metadata produk, lalu membandingkannya via LLM. |
| `/api/go/[productId]` | `GET` | Mencatat klik ke tabel `affiliate_clicks` secara *asynchronous*, lalu melakukan `302 Redirect` ke `affiliate_url`. |
| `/api/admin/products` | `POST` | Endpoint terproteksi untuk memasukkan/memperbarui katalog produk sekaligus men-generate `embedding` otomatis. |

---

## 5. Desain UI/UX & Sistem Desain (*Design System*)

### Prinsip Desain
1. **Clean & High-Trust:** Menghindari tampilan penuh iklan berkedip seperti situs pembanding harga lama. Fokus pada keterbacaan data.
2. **Mobile-First:** Mayoritas pembeli e-commerce Indonesia mengakses lewat ponsel (sering kali berpindah dari TikTok/Instagram ke browser).
3. **Progressive Disclosure:** Tampilkan status proses AI secara transparan (*"Mencari produk..."* $\rightarrow$ *"Menganalisis ulasan..."*) agar waktu tunggu 3–4 detik terasa cepat.

### Palet Warna & Tipografi
* **Background Utama:** `#FAFAFA` (Off-white bersih) & `#FFFFFF` (Kartu produk).
* **Warna Primer (Aksi/Brand):** `#0F766E` (Teal / Hijau Zamrud — memberi kesan tepercaya, cerdas, dan netral terhadap warna marketplace).
* **Warna Aksen (Badge & Skor):**
  * *Paling Sesuai:* `#0F766E` (Teal)
  * *Paling Hemat:* `#15803D` (Hijau)
  * *Peringatan/Keluhan:* `#B45309` (Amber) dengan latar `#FEF3C7`.
* **Tipografi:** `Plus Jakarta Sans` (untuk heading & angka harga agar tajam) + `Inter` (untuk teks deskripsi dan tabel).

### Struktur Layout Halaman Utama (Wireframe)

```text
+-------------------------------------------------------+
|  [Logo BelanjaAI]             [Cara Kerja] [Riwayat]  |
+-------------------------------------------------------+
|                                                       |
|      Cari Produk Terbaik Tanpa Ribet Riset 1 Jam      |
|                                                       |
|   [ Tab: Cari Kebutuhan ]  [ Tab: Bandingkan Link ]   |
|  +-------------------------------------------------+  |
|  | Ketik kebutuhanmu, misal: "pelembap kulit       |  |
|  | berminyak di bawah 120rb tanpa parfum..."       |  |
|  |                                     [ Cari AI ] |  |
|  +-------------------------------------------------+  |
|  Chip Contoh: [Laptop 7jt] [Sunscreen No Whitecast]   |
|                                                       |
+-------------------------------------------------------+
```

### Struktur Halaman Hasil Rekomendasi
1. **Ringkasan AI (Executive Summary):** 2–3 kalimat kesimpulan langsung menjawab pertanyaan pengguna.
2. **3 Kartu Pemenang (Grid 3 Kolom di Desktop / Carousel di Mobile):**
   * Badge Pemenang (*Paling Sesuai* / *Paling Hemat* / *Alternatif*).
   * Foto produk, Nama, Harga, dan Estimasi Harga per Unit (misal: *Rp2.100 / ml*).
   * 2 poin **Kelebihan Utama** & 1 poin **Perlu Diperhatikan**.
   * Tombol CTA jelas: **"Cek di Shopee / Tokopedia ↗"**.
3. **Tabel Perbandingan Ringkas:** Membandingkan 3 produk secara *side-by-side* pada 4–5 spesifikasi terpenting.
4. **Input Percakapan Lanjutan (Sticky Bottom Bar):** Memungkinkan pengguna mengetik *"cari yang ukurannya lebih besar"* atau *"filter khusus toko official"*.

---

## 6. Strategi Performa, Caching, & Keamanan

* **Semantic / Exact Caching (Upstash Redis):**
  * Pencarian populer (misal: *"sunscreen kulit berminyak"*) di-cache selama **12 jam** untuk memangkas biaya API LLM dan menurunkan latensi menjadi $< 300\text{ ms}$.
* **Rate Limiting:**
  * Batasi pengguna anonim maksimal **10 pencarian / jam per IP** menggunakan `@upstash/ratelimit` untuk mencegah penyalahgunaan token AI.
* **Validasi Input & Keamanan Link:**
  * Pada fitur *Paste Link Comparator*, hanya izinkan domain marketplace yang masuk *whitelist* (Shopee, Tokopedia, TikTok Shop, Blibli) untuk mencegah serangan SSRF (*Server-Side Request Forgery*).