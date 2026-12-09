-- BelanjaAI Supabase PostgreSQL + pgvector Schema
-- Reference: docs/design.md Section 3

CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Tabel Produk (Katalog Terkurasi / Feed Afiliasi)
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    category TEXT NOT NULL,
    price INTEGER NOT NULL CHECK (price >= 0),
    unit_size TEXT,
    image_url TEXT,
    marketplace TEXT NOT NULL CHECK (marketplace IN ('shopee', 'tokopedia', 'tiktok', 'blibli')),
    affiliate_url TEXT NOT NULL,
    specs JSONB DEFAULT '{}'::jsonb,
    review_summary JSONB DEFAULT '{}'::jsonb,
    embedding VECTOR(768),
    is_active BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category_price ON products (category, price);
CREATE INDEX IF NOT EXISTS idx_products_embedding ON products USING ivfflat (embedding vector_cosine_ops);

-- 2. Tabel Sesi Pencarian
CREATE TABLE IF NOT EXISTS search_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mode TEXT NOT NULL CHECK (mode IN ('natural_search', 'link_compare')),
    raw_query TEXT NOT NULL,
    parsed_criteria JSONB,
    ai_response JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabel Pelacakan Klik Afiliasi (Monetisasi)
CREATE TABLE IF NOT EXISTS affiliate_clicks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES search_sessions(id) ON DELETE SET NULL,
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    marketplace TEXT NOT NULL,
    user_agent TEXT,
    clicked_at TIMESTAMPTZ DEFAULT NOW()
);

-- Hybrid retrieval RPC combining hard SQL filters with pgvector cosine similarity
CREATE OR REPLACE FUNCTION match_products(
    query_embedding VECTOR(768),
    filter_category TEXT DEFAULT NULL,
    filter_max_price INTEGER DEFAULT NULL,
    match_count INTEGER DEFAULT 8
)
RETURNS TABLE (
    id UUID,
    name TEXT,
    brand TEXT,
    category TEXT,
    price INTEGER,
    unit_size TEXT,
    image_url TEXT,
    marketplace TEXT,
    affiliate_url TEXT,
    specs JSONB,
    review_summary JSONB,
    similarity DOUBLE PRECISION
)
LANGUAGE sql
STABLE
AS $$
    SELECT
        p.id,
        p.name,
        p.brand,
        p.category,
        p.price,
        p.unit_size,
        p.image_url,
        p.marketplace,
        p.affiliate_url,
        p.specs,
        p.review_summary,
        1 - (p.embedding <=> query_embedding) AS similarity
    FROM products p
    WHERE p.is_active = TRUE
      AND (filter_category IS NULL OR p.category = filter_category)
      AND (filter_max_price IS NULL OR p.price <= filter_max_price)
      AND p.embedding IS NOT NULL
    ORDER BY p.embedding <=> query_embedding
    LIMIT match_count;
$$;
