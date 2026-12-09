-- 0005_requests_and_attachments.sql
-- Customer purchase, service, and procurement requests

CREATE TABLE purchase_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  request_type request_type NOT NULL DEFAULT 'product',
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  subcategory_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  location_id UUID NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  budget_min_ugx BIGINT CHECK (budget_min_ugx IS NULL OR budget_min_ugx >= 0),
  budget_max_ugx BIGINT CHECK (budget_max_ugx IS NULL OR budget_max_ugx >= 0),
  currency TEXT NOT NULL DEFAULT 'UGX',
  quantity NUMERIC(12,2),
  quantity_unit TEXT,
  deadline_date DATE,
  urgency request_urgency NOT NULL DEFAULT 'normal',
  status request_status NOT NULL DEFAULT 'pending_verification',
  contact_name TEXT NOT NULL,
  contact_phone TEXT,
  contact_email TEXT,
  consent_to_share_contact BOOLEAN NOT NULL DEFAULT FALSE,
  contact_verified_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days'),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_purchase_requests_customer ON purchase_requests(customer_id, status);
CREATE INDEX idx_purchase_requests_cat_loc ON purchase_requests(category_id, location_id, status);
CREATE INDEX idx_purchase_requests_status ON purchase_requests(status, created_at DESC);

CREATE TRIGGER trg_purchase_requests_updated_at
  BEFORE UPDATE ON purchase_requests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE request_attributes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL UNIQUE REFERENCES purchase_requests(id) ON DELETE CASCADE,
  attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_request_attributes_jsonb ON request_attributes USING GIN(attributes);

CREATE TRIGGER trg_request_attributes_updated_at
  BEFORE UPDATE ON request_attributes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE request_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES purchase_requests(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_request_attachments_req ON request_attachments(request_id);
