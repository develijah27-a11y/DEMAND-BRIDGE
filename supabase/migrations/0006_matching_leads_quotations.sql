-- 0006_matching_leads_quotations.sql
-- Matching, Leads, Quotations, Outcomes, Reviews, Complaints

CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES purchase_requests(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  score NUMERIC(5,2) NOT NULL DEFAULT 0,
  score_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  match_reasons TEXT[] NOT NULL DEFAULT '{}',
  is_manual_override BOOLEAN NOT NULL DEFAULT FALSE,
  override_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  override_reason TEXT,
  is_excluded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, business_id)
);

CREATE INDEX idx_matches_request ON matches(request_id, score DESC);
CREATE INDEX idx_matches_business ON matches(business_id);

CREATE TABLE leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID UNIQUE REFERENCES matches(id) ON DELETE SET NULL,
  request_id UUID NOT NULL REFERENCES purchase_requests(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  status lead_status NOT NULL DEFAULT 'new',
  lead_fee_ugx INTEGER NOT NULL DEFAULT 0 CHECK (lead_fee_ugx >= 0),
  is_billable BOOLEAN NOT NULL DEFAULT TRUE,
  contact_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  accepted_at TIMESTAMPTZ,
  declined_at TIMESTAMPTZ,
  contacted_at TIMESTAMPTZ,
  quoted_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  lost_reason lost_reason_code,
  lost_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, business_id)
);

CREATE INDEX idx_leads_business_status ON leads(business_id, status, created_at DESC);
CREATE INDEX idx_leads_request ON leads(request_id);

CREATE TRIGGER trg_leads_updated_at
  BEFORE UPDATE ON leads
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE lead_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  from_status lead_status,
  to_status lead_status NOT NULL,
  note TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_lead_events_lead ON lead_events(lead_id, created_at DESC);

CREATE TABLE quotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  request_id UUID NOT NULL REFERENCES purchase_requests(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  subtotal_ugx BIGINT NOT NULL DEFAULT 0 CHECK (subtotal_ugx >= 0),
  delivery_fee_ugx BIGINT NOT NULL DEFAULT 0 CHECK (delivery_fee_ugx >= 0),
  labour_fee_ugx BIGINT NOT NULL DEFAULT 0 CHECK (labour_fee_ugx >= 0),
  total_ugx BIGINT NOT NULL DEFAULT 0 CHECK (total_ugx >= 0),
  currency TEXT NOT NULL DEFAULT 'UGX',
  availability_summary TEXT NOT NULL,
  delivery_timeline TEXT NOT NULL,
  warranty_terms TEXT,
  conditions TEXT,
  additional_notes TEXT,
  valid_until DATE NOT NULL,
  status quotation_status NOT NULL DEFAULT 'submitted',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  selected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_quotations_request ON quotations(request_id, status);
CREATE INDEX idx_quotations_business ON quotations(business_id, status);
CREATE INDEX idx_quotations_lead ON quotations(lead_id);

CREATE TRIGGER trg_quotations_updated_at
  BEFORE UPDATE ON quotations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE quotation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id UUID NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL,
  description TEXT,
  quantity NUMERIC(12,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit TEXT DEFAULT 'unit',
  unit_price_ugx BIGINT NOT NULL CHECK (unit_price_ugx >= 0),
  total_price_ugx BIGINT NOT NULL CHECK (total_price_ugx >= 0),
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX idx_quotation_items_quote ON quotation_items(quotation_id);

CREATE TABLE transaction_outcomes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL UNIQUE REFERENCES purchase_requests(id) ON DELETE CASCADE,
  selected_quotation_id UUID REFERENCES quotations(id) ON DELETE SET NULL,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status transaction_outcome_status NOT NULL DEFAULT 'pending',
  agreed_amount_ugx BIGINT,
  customer_confirmed_at TIMESTAMPTZ,
  merchant_confirmed_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_transaction_outcomes_updated_at
  BEFORE UPDATE ON transaction_outcomes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_outcome_id UUID NOT NULL UNIQUE REFERENCES transaction_outcomes(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reviews_business ON reviews(business_id, is_published);

CREATE TABLE complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  against_business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
  request_id UUID REFERENCES purchase_requests(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status complaint_status NOT NULL DEFAULT 'open',
  assigned_admin_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  resolution_notes TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_complaints_status ON complaints(status, created_at DESC);

CREATE TRIGGER trg_complaints_updated_at
  BEFORE UPDATE ON complaints
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
