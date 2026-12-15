-- 0015_orders_coordination_and_idempotency.sql
-- Confirmed Orders, Pickup/Delivery Scheduling, Mutual Order Change Requests, Catalogue Showcase, & Concurrency Indexes

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL UNIQUE REFERENCES purchase_requests(id) ON DELETE CASCADE,
  quotation_id UUID NOT NULL UNIQUE REFERENCES quotations(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
  accepted_total_ugx BIGINT NOT NULL CHECK (accepted_total_ugx >= 0),
  accepted_delivery_fee_ugx BIGINT NOT NULL DEFAULT 0 CHECK (accepted_delivery_fee_ugx >= 0),
  accepted_terms_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  fulfillment_method TEXT NOT NULL DEFAULT 'delivery' CHECK (fulfillment_method IN ('pickup', 'delivery')),
  delivery_address TEXT,
  pickup_location TEXT,
  scheduled_date DATE,
  time_slot TEXT,
  merchant_schedule_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  merchant_confirmed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (
    status IN (
      'confirmed',
      'scheduled',
      'in_progress',
      'ready_for_pickup',
      'out_for_delivery',
      'completed',
      'cancelled',
      'disputed'
    )
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  proposed_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  proposer_role TEXT NOT NULL CHECK (proposer_role IN ('customer', 'merchant')),
  proposed_fulfillment_method TEXT CHECK (proposed_fulfillment_method IN ('pickup', 'delivery')),
  proposed_address TEXT,
  proposed_date DATE,
  proposed_time_slot TEXT,
  proposed_delivery_fee_ugx BIGINT CHECK (proposed_delivery_fee_ugx >= 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  responded_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Optional Merchant Catalogue Showcase enhancements
ALTER TABLE business_capabilities ADD COLUMN IF NOT EXISTS photo_storage_path TEXT;
ALTER TABLE business_capabilities ADD COLUMN IF NOT EXISTS indicative_price_ugx BIGINT;

-- Idempotency & Performance Indexes
CREATE UNIQUE INDEX IF NOT EXISTS idx_quotations_one_active_per_lead
  ON quotations(lead_id)
  WHERE status IN ('submitted', 'viewed', 'shortlisted', 'selected');

CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_business ON orders(business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_changes_order ON order_change_requests(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quotations_request_status ON quotations(request_id, status);

-- Updated-at trigger for orders
DROP TRIGGER IF EXISTS trg_orders_updated_at ON orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Row Level Security
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_change_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS orders_read ON orders;
CREATE POLICY orders_read ON orders FOR SELECT
  USING (
    customer_id = auth.uid()
    OR is_business_member(business_id)
    OR is_admin_or_owner()
  );

DROP POLICY IF EXISTS order_change_requests_read ON order_change_requests;
CREATE POLICY order_change_requests_read ON order_change_requests FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = auth.uid()
          OR is_business_member(o.business_id)
          OR is_admin_or_owner()
        )
    )
  );
