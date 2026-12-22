-- =========================================================
-- ARAMKY Gold OS — Customer Vault Supabase Setup (v180)
-- Run this SQL inside Supabase SQL Editor
-- =========================================================

-- 1. Customer Vaults Table (Private by default, optional public share link)
CREATE TABLE IF NOT EXISTS public.customer_vaults (
  user_id UUID PRIMARY KEY,
  email TEXT NOT NULL,
  nickname TEXT NOT NULL DEFAULT 'مقتنياتي',
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  share_id TEXT UNIQUE NOT NULL,
  items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Unique Invoice Claims Table (Guarantees 1 invoice = 1 vault forever)
CREATE TABLE IF NOT EXISTS public.customer_vault_claims (
  verify_code TEXT PRIMARY KEY,
  user_id UUID NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.customer_vaults ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_vault_claims ENABLE ROW LEVEL SECURITY;

-- 4. Policies for customer_vaults
DROP POLICY IF EXISTS "Vault owner full access" ON public.customer_vaults;
CREATE POLICY "Vault owner full access"
  ON public.customer_vaults
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Public shared vaults readable" ON public.customer_vaults;
CREATE POLICY "Public shared vaults readable"
  ON public.customer_vaults
  FOR SELECT
  USING (is_public = TRUE);

-- 5. Policies for customer_vault_claims
DROP POLICY IF EXISTS "Owner can claim unclaimed invoice" ON public.customer_vault_claims;
CREATE POLICY "Owner can claim unclaimed invoice"
  ON public.customer_vault_claims
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Anyone authenticated can check claim status" ON public.customer_vault_claims;
CREATE POLICY "Anyone authenticated can check claim status"
  ON public.customer_vault_claims
  FOR SELECT
  USING (TRUE);

-- =========================================================
-- Supabase Email Template (Authentication -> Email Templates -> Magic Link / OTP)
-- Paste this HTML so customers receive the 6-digit code clearly:
--
-- <h2>رمز الدخول إلى خزنة أرامكي</h2>
-- <p>استخدم الرمز التالي المكوّن من 6 أرقام لتسجيل الدخول إلى خزنتك:</p>
-- <div style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#C9A84C;background:#0A0A0C;padding:16px;border-radius:12px;text-align:center;">
--   {{ .Token }}
-- </div>
-- <p>إذا لم تطلب هذا الرمز، يمكنك تجاهل الرسالة بأمان.</p>
-- =========================================================
