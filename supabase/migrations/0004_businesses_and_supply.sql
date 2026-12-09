-- 0004_businesses_and_supply.sql
-- Merchant businesses, memberships, categories, capabilities, and service areas

CREATE TABLE businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  logo_url TEXT,
  cover_url TEXT,
  primary_phone TEXT,
  whatsapp_phone TEXT,
  business_email TEXT,
  website_url TEXT,
  headquarters_location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
  physical_address TEXT,
  operating_hours JSONB NOT NULL DEFAULT '{}'::jsonb,
  registration_number TEXT,
  tin_number TEXT,
  verification_documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  verification_status verification_status NOT NULL DEFAULT 'unverified',
  verification_notes TEXT,
  verified_at TIMESTAMPTZ,
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status business_status NOT NULL DEFAULT 'pending',
  is_accepting_leads BOOLEAN NOT NULL DEFAULT TRUE,
  covers_all_uganda BOOLEAN NOT NULL DEFAULT FALSE,
  response_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  avg_response_minutes INTEGER,
  last_active_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_businesses_owner ON businesses(owner_profile_id);
CREATE INDEX idx_businesses_status_verif ON businesses(status, verification_status, is_accepting_leads);
CREATE INDEX idx_businesses_hq_location ON businesses(headquarters_location_id);

CREATE TRIGGER trg_businesses_updated_at
  BEFORE UPDATE ON businesses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE business_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  member_role business_member_role NOT NULL DEFAULT 'owner',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, profile_id)
);

CREATE INDEX idx_business_members_profile ON business_members(profile_id, is_active);

CREATE TABLE business_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, category_id)
);

CREATE INDEX idx_business_categories_cat ON business_categories(category_id, business_id);

CREATE TABLE business_capabilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  capability_type TEXT NOT NULL CHECK (capability_type IN ('product', 'service', 'procurement')),
  title TEXT NOT NULL,
  description TEXT,
  keywords TEXT[] NOT NULL DEFAULT '{}',
  min_order_ugx INTEGER,
  max_order_ugx INTEGER,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_business_capabilities_biz ON business_capabilities(business_id, is_available);
CREATE INDEX idx_business_capabilities_keywords ON business_capabilities USING GIN(keywords);

CREATE TRIGGER trg_business_capabilities_updated_at
  BEFORE UPDATE ON business_capabilities
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE business_service_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  delivery_available BOOLEAN NOT NULL DEFAULT TRUE,
  onsite_service_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, location_id)
);

CREATE INDEX idx_business_service_areas_loc ON business_service_areas(location_id, business_id);

CREATE TABLE saved_businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (customer_id, business_id)
);
