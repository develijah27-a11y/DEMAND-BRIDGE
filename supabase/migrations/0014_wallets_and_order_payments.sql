-- 0014_wallets_and_order_payments.sql
-- Closed-loop Wallet, Order Payment, Platform Commission Split, and Payout Ledger

CREATE TYPE wallet_owner_type AS ENUM ('customer', 'merchant', 'platform');
CREATE TYPE wallet_tx_type AS ENUM (
  'topup',
  'order_payment_debit',
  'escrow_hold',
  'sale_credit',
  'platform_fee_credit',
  'payout_debit',
  'refund_credit',
  'adjustment'
);
CREATE TYPE order_payment_status AS ENUM (
  'pending_verification',
  'held_in_escrow',
  'released_to_merchant',
  'refunded',
  'disputed'
);
CREATE TYPE payout_status AS ENUM ('pending', 'processing', 'paid', 'rejected');

CREATE TABLE IF NOT EXISTS wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_type wallet_owner_type NOT NULL,
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
  currency TEXT NOT NULL DEFAULT 'UGX',
  available_balance_ugx BIGINT NOT NULL DEFAULT 0 CHECK (available_balance_ugx >= 0),
  escrow_balance_ugx BIGINT NOT NULL DEFAULT 0 CHECK (escrow_balance_ugx >= 0),
  total_earned_ugx BIGINT NOT NULL DEFAULT 0,
  total_fees_paid_ugx BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_type, profile_id),
  UNIQUE (owner_type, business_id)
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id UUID NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
  tx_type wallet_tx_type NOT NULL,
  amount_ugx BIGINT NOT NULL,
  balance_after_ugx BIGINT NOT NULL,
  reference_type TEXT,
  reference_id UUID,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed', 'reversed')),
  provider TEXT,
  provider_reference TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id UUID NOT NULL UNIQUE REFERENCES quotations(id) ON DELETE CASCADE,
  request_id UUID NOT NULL REFERENCES purchase_requests(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('wallet', 'mtn_momo', 'airtel_money', 'bank_transfer')),
  provider_reference TEXT,
  gross_amount_ugx BIGINT NOT NULL CHECK (gross_amount_ugx > 0),
  platform_fee_rate NUMERIC(5,4) NOT NULL DEFAULT 0.0500,
  platform_fee_ugx BIGINT NOT NULL DEFAULT 0 CHECK (platform_fee_ugx >= 0),
  merchant_net_ugx BIGINT NOT NULL CHECK (merchant_net_ugx >= 0),
  status order_payment_status NOT NULL DEFAULT 'pending_verification',
  paid_at TIMESTAMPTZ,
  released_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payout_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id UUID NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  amount_ugx BIGINT NOT NULL CHECK (amount_ugx > 0),
  payout_method TEXT NOT NULL CHECK (payout_method IN ('mtn_momo', 'airtel_money', 'bank_transfer')),
  account_number TEXT NOT NULL,
  account_name TEXT NOT NULL,
  status payout_status NOT NULL DEFAULT 'pending',
  provider_reference TEXT,
  admin_notes TEXT,
  processed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wallets_profile ON wallets(profile_id);
CREATE INDEX IF NOT EXISTS idx_wallets_business ON wallets(business_id);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_wallet ON wallet_transactions(wallet_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_payments_customer ON order_payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_order_payments_business ON order_payments(business_id);
CREATE INDEX IF NOT EXISTS idx_payout_requests_business ON payout_requests(business_id, status);

-- Seed default platform commission rate setting (5% = 0.05)
INSERT INTO platform_settings (key, value, description)
VALUES ('platform_commission_rate', '{"rate": 0.05}'::jsonb, 'Platform fee rate deducted from completed order payments before merchant payout')
ON CONFLICT (key) DO NOTHING;

-- Ensure singleton platform/admin wallet exists
INSERT INTO wallets (owner_type, currency)
SELECT 'platform', 'UGX'
WHERE NOT EXISTS (SELECT 1 FROM wallets WHERE owner_type = 'platform');

-- Row Level Security
ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payout_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY wallets_read ON wallets FOR SELECT
  USING (
    profile_id = auth.uid()
    OR (business_id IS NOT NULL AND is_business_member(business_id))
    OR is_admin_or_owner()
  );

CREATE POLICY wallet_tx_read ON wallet_transactions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM wallets w
      WHERE w.id = wallet_id
        AND (
          w.profile_id = auth.uid()
          OR (w.business_id IS NOT NULL AND is_business_member(w.business_id))
          OR is_admin_or_owner()
        )
    )
  );

CREATE POLICY order_payments_read ON order_payments FOR SELECT
  USING (
    customer_id = auth.uid()
    OR is_business_member(business_id)
    OR is_admin_or_owner()
  );

CREATE POLICY payout_requests_read ON payout_requests FOR SELECT
  USING (
    is_business_member(business_id)
    OR is_admin_or_owner()
  );
