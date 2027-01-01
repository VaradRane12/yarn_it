-- Supabase schema for Next.js Commerce

-- Products
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  handle TEXT UNIQUE NOT NULL,
  available_for_sale BOOLEAN DEFAULT TRUE,
  title TEXT,
  description TEXT,
  description_html TEXT,
  options JSONB,
  price_range JSONB,
  variants JSONB,
  featured_image JSONB,
  images JSONB,
  seo JSONB,
  tags TEXT[],
  updated_at TIMESTAMPTZ DEFAULT now(),
  collection_handles TEXT[],
  recommendation_ids TEXT[],
  sales_rank INT
);

-- Collections
CREATE TABLE IF NOT EXISTS collections (
  handle TEXT PRIMARY KEY,
  title TEXT,
  description TEXT,
  seo JSONB,
  updated_at TIMESTAMPTZ DEFAULT now(),
  hidden BOOLEAN DEFAULT FALSE
);

-- Pages
CREATE TABLE IF NOT EXISTS pages (
  id TEXT PRIMARY KEY,
  title TEXT,
  handle TEXT UNIQUE,
  body TEXT,
  body_summary TEXT,
  seo JSONB,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Menus (flat list of menu items; grouped by handle)
CREATE TABLE IF NOT EXISTS menus (
  id SERIAL PRIMARY KEY,
  handle TEXT,
  title TEXT,
  path TEXT,
  position INT DEFAULT 0
);

-- Orders (manual UPI flow)
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  shipping_name TEXT,
  shipping_line1 TEXT,
  shipping_line2 TEXT,
  shipping_city TEXT,
  shipping_state TEXT,
  shipping_postal_code TEXT,
  shipping_country TEXT,
  shipping_phone TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
  customer_email TEXT,
  guest_email TEXT,
  shipping_name TEXT,
  shipping_line1 TEXT,
  shipping_line2 TEXT,
  shipping_city TEXT,
  shipping_state TEXT,
  shipping_postal_code TEXT,
  shipping_country TEXT,
  shipping_phone TEXT,
  status TEXT DEFAULT 'pending',
  payment_method TEXT DEFAULT 'upi',
  payment_status TEXT DEFAULT 'pending',
  currency_code TEXT,
  total_amount NUMERIC(12, 2),
  cart_snapshot JSONB,
  payment_reference TEXT,
  balance_amount NUMERIC(12, 2) DEFAULT 0, -- still owed after the 50% deposit
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Optional: simple ACL table for tracking service keys (not required)
CREATE TABLE IF NOT EXISTS app_keys (
  id SERIAL PRIMARY KEY,
  name TEXT,
  key TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Estimator History
CREATE TABLE IF NOT EXISTS estimate_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create storage bucket if not exists (Requires the storage schema to exist, handled by Supabase)
INSERT INTO storage.buckets (id, name, public) 
VALUES ('estimate_uploads', 'estimate_uploads', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public Access"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'estimate_uploads');

CREATE POLICY "Authenticated Insert"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'estimate_uploads');

ALTER TABLE orders ADD COLUMN IF NOT EXISTS balance_amount NUMERIC(12, 2) DEFAULT 0;
-- Set when the customer presses "ship it" from their order email.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_confirmed_at TIMESTAMPTZ;
-- Last "how it was made" email sent for a product: { message, photos, steps }.
ALTER TABLE products ADD COLUMN IF NOT EXISTS making_email JSONB;

-- Customer reviews. RLS on with no policies: only the server (service key) can read or write.
CREATE TABLE IF NOT EXISTS reviews (
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_handle TEXT NOT NULL,
  name TEXT NOT NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (order_id, product_handle)
);
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

-- Anyone can review from the product page: those rows have an email and no order.
ALTER TABLE reviews DROP CONSTRAINT IF EXISTS reviews_pkey;
ALTER TABLE reviews ALTER COLUMN order_id DROP NOT NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid();
ALTER TABLE reviews ADD PRIMARY KEY (id);
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS email TEXT;
-- Hidden until approved in /admin.
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS approved BOOLEAN NOT NULL DEFAULT FALSE;
CREATE UNIQUE INDEX IF NOT EXISTS reviews_order_product ON reviews (order_id, product_handle);
CREATE UNIQUE INDEX IF NOT EXISTS reviews_email_product ON reviews (email, product_handle);
