-- 0001_enums_and_extensions.sql
-- Extensions and controlled enum types for DemandBridge

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- User & Business Roles
CREATE TYPE user_role AS ENUM ('customer', 'merchant', 'admin', 'owner');
CREATE TYPE business_member_role AS ENUM ('owner', 'manager', 'staff');

-- Business Statuses
CREATE TYPE business_status AS ENUM ('pending', 'active', 'paused', 'suspended', 'archived');
CREATE TYPE verification_status AS ENUM ('unverified', 'pending_review', 'verified', 'rejected');

-- Geography & Coverage
CREATE TYPE coverage_status AS ENUM (
  'available_for_registration',
  'limited_coverage',
  'active_network',
  'temporarily_unavailable'
);

-- Requests
CREATE TYPE request_type AS ENUM ('product', 'service', 'procurement');
CREATE TYPE request_urgency AS ENUM ('low', 'normal', 'high', 'urgent');
CREATE TYPE request_status AS ENUM (
  'draft',
  'pending_verification',
  'verified',
  'matching',
  'matched',
  'offers_received',
  'selected',
  'fulfilled',
  'cancelled',
  'expired'
);

-- Leads & Matching
CREATE TYPE lead_status AS ENUM ('new', 'accepted', 'declined', 'contacted', 'quoted', 'won', 'lost');
CREATE TYPE lost_reason_code AS ENUM (
  'price_too_high',
  'out_of_stock',
  'location_mismatch',
  'customer_unresponsive',
  'competitor_chosen',
  'timeline_mismatch',
  'invalid_request',
  'other'
);

-- Quotations & Outcomes
CREATE TYPE quotation_status AS ENUM ('draft', 'submitted', 'viewed', 'shortlisted', 'selected', 'rejected', 'expired', 'withdrawn');
CREATE TYPE transaction_outcome_status AS ENUM ('pending', 'confirmed_sale', 'not_completed', 'disputed');

-- Complaints
CREATE TYPE complaint_status AS ENUM ('open', 'under_review', 'resolved', 'dismissed');

-- Billing & Subscriptions
CREATE TYPE subscription_status AS ENUM ('active', 'past_due', 'cancelled', 'expired');
CREATE TYPE billing_charge_type AS ENUM ('lead_charge', 'subscription_fee', 'adjustment');
CREATE TYPE billing_record_status AS ENUM ('pending', 'invoiced', 'paid', 'refunded', 'waived', 'disputed');
CREATE TYPE payment_status AS ENUM ('pending', 'verified', 'failed', 'reversed');
CREATE TYPE payment_provider AS ENUM ('mtn_momo', 'airtel_money', 'bank_transfer', 'manual');
CREATE TYPE refund_status AS ENUM ('requested', 'approved', 'processed', 'rejected');

-- Notifications
CREATE TYPE notification_channel AS ENUM ('in_app', 'email', 'sms', 'whatsapp');
CREATE TYPE delivery_status AS ENUM ('pending', 'sent', 'failed', 'skipped_unconfigured');

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
-- 0002_profiles_and_locations.sql
-- User profiles linked to auth.users and Uganda geographic locations

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL DEFAULT 'customer',
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT,
  phone TEXT,
  phone_verified_at TIMESTAMPTZ,
  email_verified_at TIMESTAMPTZ,
  avatar_url TEXT,
  default_location_id UUID,
  privacy_settings JSONB NOT NULL DEFAULT '{"allow_contact_sharing": false, "marketing_opt_in": false}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_profiles_phone ON profiles(phone) WHERE phone IS NOT NULL;
CREATE INDEX idx_profiles_email ON profiles(email) WHERE email IS NOT NULL;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Automatically create a profile when a new auth.users row is created
CREATE OR REPLACE FUNCTION handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  assigned_role user_role := 'customer';
  meta_role TEXT;
BEGIN
  meta_role := NEW.raw_user_meta_data->>'intended_role';
  -- Only allow customer or merchant self-registration; admin/owner must be granted explicitly
  IF meta_role = 'merchant' THEN
    assigned_role := 'merchant';
  END IF;

  INSERT INTO public.profiles (id, role, full_name, email, phone, email_verified_at, phone_verified_at)
  VALUES (
    NEW.id,
    assigned_role,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    NEW.phone,
    NEW.email_confirmed_at,
    NEW.phone_confirmed_at
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_auth_user();

-- Uganda Locations (Regions, Districts, Sub-counties/Towns)
CREATE TABLE locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES locations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  level TEXT NOT NULL CHECK (level IN ('country', 'region', 'district', 'city_area')),
  region_name TEXT,
  coverage_status coverage_status NOT NULL DEFAULT 'available_for_registration',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_locations_parent ON locations(parent_id);
CREATE INDEX idx_locations_coverage ON locations(coverage_status, is_active);

ALTER TABLE profiles
  ADD CONSTRAINT fk_profiles_default_location
  FOREIGN KEY (default_location_id) REFERENCES locations(id) ON DELETE SET NULL;

CREATE TRIGGER trg_locations_updated_at
  BEFORE UPDATE ON locations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
-- 0003_categories_and_attributes.sql
-- Dynamic, admin-configurable category & attribute schema

CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  icon_name TEXT DEFAULT 'Layers',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_visible_publicly BOOLEAN NOT NULL DEFAULT TRUE,
  lead_price_ugx INTEGER NOT NULL DEFAULT 3000 CHECK (lead_price_ugx >= 0),
  max_matches_per_request INTEGER NOT NULL DEFAULT 5 CHECK (max_matches_per_request BETWEEN 1 AND 15),
  requires_merchant_verification BOOLEAN NOT NULL DEFAULT TRUE,
  matching_config JSONB NOT NULL DEFAULT '{"min_score": 25}'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_categories_parent ON categories(parent_id);
CREATE INDEX idx_categories_active_public ON categories(is_active, is_visible_publicly);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Dynamic request fields configurable per category
CREATE TABLE category_attributes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  label TEXT NOT NULL,
  field_type TEXT NOT NULL CHECK (field_type IN ('text', 'number', 'select', 'multiselect', 'boolean', 'textarea')),
  applies_to_request_type request_type, -- NULL means applies to all request types
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  placeholder TEXT,
  sort_order INTEGER NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (category_id, field_key)
);

CREATE INDEX idx_category_attributes_category ON category_attributes(category_id, is_active);

CREATE TRIGGER trg_category_attributes_updated_at
  BEFORE UPDATE ON category_attributes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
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
-- 0007_messaging_and_notifications.sql
-- Consent-gated conversations and centralized notifications

CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES purchase_requests(id) ON DELETE CASCADE,
  lead_id UUID UNIQUE REFERENCES leads(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_message_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_conversations_customer ON conversations(customer_id);
CREATE INDEX idx_conversations_business ON conversations(business_id);

CREATE TABLE conversation_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  last_read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (conversation_id, profile_id)
);

CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  is_system_message BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_conversation ON messages(conversation_id, created_at ASC);

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  action_url TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_unread ON notifications(user_id, read_at, created_at DESC);

CREATE TABLE notification_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  channel notification_channel NOT NULL,
  status delivery_status NOT NULL DEFAULT 'pending',
  provider TEXT,
  provider_message_id TEXT,
  error_message TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notification_deliveries_notif ON notification_deliveries(notification_id);
-- 0008_billing_audit_settings.sql
-- Subscriptions, Billing Ledger, Payments, Refunds, Audit Logs, Platform Settings & Events

CREATE TABLE subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  monthly_price_ugx INTEGER NOT NULL DEFAULT 0 CHECK (monthly_price_ugx >= 0),
  monthly_lead_allowance INTEGER NOT NULL DEFAULT 5,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_subscription_plans_updated_at
  BEFORE UPDATE ON subscription_plans
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES subscription_plans(id) ON DELETE RESTRICT,
  status subscription_status NOT NULL DEFAULT 'active',
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  current_period_end TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  leads_used_in_period INTEGER NOT NULL DEFAULT 0,
  auto_renew BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_business ON subscriptions(business_id, status);

CREATE TRIGGER trg_subscriptions_updated_at
  BEFORE UPDATE ON subscriptions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE billing_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  charge_type billing_charge_type NOT NULL,
  lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
  subscription_id UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  amount_ugx INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'UGX',
  status billing_record_status NOT NULL DEFAULT 'pending',
  dispute_status TEXT CHECK (dispute_status IN ('none', 'open', 'resolved', 'rejected')) DEFAULT 'none',
  dispute_reason TEXT,
  due_date DATE,
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Prevent duplicate lead billing for the same lead
  UNIQUE (lead_id, charge_type)
);

CREATE INDEX idx_billing_records_business ON billing_records(business_id, status, created_at DESC);

CREATE TRIGGER trg_billing_records_updated_at
  BEFORE UPDATE ON billing_records
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE payment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  billing_record_id UUID NOT NULL REFERENCES billing_records(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  amount_ugx INTEGER NOT NULL CHECK (amount_ugx > 0),
  currency TEXT NOT NULL DEFAULT 'UGX',
  provider payment_provider NOT NULL,
  provider_reference TEXT NOT NULL,
  status payment_status NOT NULL DEFAULT 'pending',
  submitted_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payment_records_billing ON payment_records(billing_record_id);
CREATE INDEX idx_payment_records_status ON payment_records(status, created_at DESC);

CREATE TRIGGER trg_payment_records_updated_at
  BEFORE UPDATE ON payment_records
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  billing_record_id UUID NOT NULL REFERENCES billing_records(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  amount_ugx INTEGER NOT NULL CHECK (amount_ugx > 0),
  reason TEXT NOT NULL,
  status refund_status NOT NULL DEFAULT 'requested',
  requested_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_refunds_updated_at
  BEFORE UPDATE ON refunds
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  actor_role user_role,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  is_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);

CREATE TABLE platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  is_owner_only BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT,
  updated_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE platform_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name TEXT NOT NULL,
  actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  request_id UUID REFERENCES purchase_requests(id) ON DELETE SET NULL,
  business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_platform_events_name_date ON platform_events(event_name, created_at DESC);
-- 0009_rls_and_security_functions.sql
-- Row Level Security policies and SECURITY DEFINER helper functions

-- Helper functions (prevent recursive RLS lookups)
CREATE OR REPLACE FUNCTION current_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION is_admin_or_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(current_user_role() IN ('admin', 'owner'), FALSE);
$$;

CREATE OR REPLACE FUNCTION is_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(current_user_role() = 'owner', FALSE);
$$;

CREATE OR REPLACE FUNCTION is_business_member(target_business_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.business_members
    WHERE business_id = target_business_id
      AND profile_id = auth.uid()
      AND is_active = TRUE
  ) OR EXISTS (
    SELECT 1 FROM public.businesses
    WHERE id = target_business_id
      AND owner_profile_id = auth.uid()
  );
$$;

-- Enable RLS on ALL tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE category_attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_capabilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_service_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE lead_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_outcomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_events ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY profiles_select_own_or_admin ON profiles FOR SELECT
  USING (id = auth.uid() OR is_admin_or_owner());
CREATE POLICY profiles_update_own ON profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = (SELECT p.role FROM profiles p WHERE p.id = auth.uid()));
CREATE POLICY profiles_owner_manage ON profiles FOR ALL
  USING (is_owner()) WITH CHECK (is_owner());

-- LOCATIONS & CATEGORIES (Public read for active; admin/owner manage)
CREATE POLICY locations_public_read ON locations FOR SELECT
  USING (is_active = TRUE OR is_admin_or_owner());
CREATE POLICY locations_admin_write ON locations FOR ALL
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

CREATE POLICY categories_public_read ON categories FOR SELECT
  USING ((is_active = TRUE AND is_visible_publicly = TRUE) OR is_admin_or_owner());
CREATE POLICY categories_admin_write ON categories FOR ALL
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

CREATE POLICY cat_attrs_public_read ON category_attributes FOR SELECT
  USING (is_active = TRUE OR is_admin_or_owner());
CREATE POLICY cat_attrs_admin_write ON category_attributes FOR ALL
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

-- BUSINESSES & SUPPLY
CREATE POLICY businesses_read ON businesses FOR SELECT
  USING (
    (status = 'active' AND deleted_at IS NULL)
    OR is_business_member(id)
    OR is_admin_or_owner()
  );
CREATE POLICY businesses_insert_merchant ON businesses FOR INSERT
  WITH CHECK (owner_profile_id = auth.uid() AND current_user_role() IN ('merchant', 'admin', 'owner'));
CREATE POLICY businesses_update_member_or_admin ON businesses FOR UPDATE
  USING (is_business_member(id) OR is_admin_or_owner())
  WITH CHECK (is_business_member(id) OR is_admin_or_owner());

CREATE POLICY business_members_read ON business_members FOR SELECT
  USING (profile_id = auth.uid() OR is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY business_members_manage ON business_members FOR ALL
  USING (is_business_member(business_id) OR is_admin_or_owner())
  WITH CHECK (is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY business_cats_read ON business_categories FOR SELECT USING (TRUE);
CREATE POLICY business_cats_write ON business_categories FOR ALL
  USING (is_business_member(business_id) OR is_admin_or_owner())
  WITH CHECK (is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY business_caps_read ON business_capabilities FOR SELECT USING (TRUE);
CREATE POLICY business_caps_write ON business_capabilities FOR ALL
  USING (is_business_member(business_id) OR is_admin_or_owner())
  WITH CHECK (is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY business_areas_read ON business_service_areas FOR SELECT USING (TRUE);
CREATE POLICY business_areas_write ON business_service_areas FOR ALL
  USING (is_business_member(business_id) OR is_admin_or_owner())
  WITH CHECK (is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY saved_businesses_own ON saved_businesses FOR ALL
  USING (customer_id = auth.uid()) WITH CHECK (customer_id = auth.uid());

-- PURCHASE REQUESTS (Strict customer isolation; merchants only see via assigned leads)
CREATE POLICY requests_select ON purchase_requests FOR SELECT
  USING (
    customer_id = auth.uid()
    OR is_admin_or_owner()
    OR EXISTS (
      SELECT 1 FROM leads l
      WHERE l.request_id = purchase_requests.id
        AND is_business_member(l.business_id)
    )
  );
CREATE POLICY requests_insert_customer ON purchase_requests FOR INSERT
  WITH CHECK (customer_id = auth.uid());
CREATE POLICY requests_update_own_or_admin ON purchase_requests FOR UPDATE
  USING (customer_id = auth.uid() OR is_admin_or_owner())
  WITH CHECK (customer_id = auth.uid() OR is_admin_or_owner());

CREATE POLICY req_attrs_select ON request_attributes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM purchase_requests pr
      WHERE pr.id = request_attributes.request_id
        AND (pr.customer_id = auth.uid() OR is_admin_or_owner() OR EXISTS (
          SELECT 1 FROM leads l WHERE l.request_id = pr.id AND is_business_member(l.business_id)
        ))
    )
  );
CREATE POLICY req_attrs_insert_own ON request_attributes FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM purchase_requests pr WHERE pr.id = request_attributes.request_id AND pr.customer_id = auth.uid()));

CREATE POLICY req_attach_select ON request_attachments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM purchase_requests pr
      WHERE pr.id = request_attachments.request_id
        AND (pr.customer_id = auth.uid() OR is_admin_or_owner() OR EXISTS (
          SELECT 1 FROM leads l WHERE l.request_id = pr.id AND is_business_member(l.business_id)
        ))
    )
  );
CREATE POLICY req_attach_insert_own ON request_attachments FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM purchase_requests pr WHERE pr.id = request_attachments.request_id AND pr.customer_id = auth.uid()));

-- MATCHES & LEADS
CREATE POLICY matches_admin_or_merchant ON matches FOR SELECT
  USING (is_admin_or_owner() OR is_business_member(business_id));
CREATE POLICY matches_admin_write ON matches FOR ALL
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

CREATE POLICY leads_select ON leads FOR SELECT
  USING (
    is_business_member(business_id)
    OR is_admin_or_owner()
    OR EXISTS (SELECT 1 FROM purchase_requests pr WHERE pr.id = leads.request_id AND pr.customer_id = auth.uid())
  );
CREATE POLICY leads_update_merchant_or_admin ON leads FOR UPDATE
  USING (is_business_member(business_id) OR is_admin_or_owner())
  WITH CHECK (is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY lead_events_select ON lead_events FOR SELECT
  USING (
    is_admin_or_owner()
    OR EXISTS (SELECT 1 FROM leads l WHERE l.id = lead_events.lead_id AND is_business_member(l.business_id))
  );
CREATE POLICY lead_events_insert ON lead_events FOR INSERT
  WITH CHECK (
    is_admin_or_owner()
    OR EXISTS (SELECT 1 FROM leads l WHERE l.id = lead_events.lead_id AND is_business_member(l.business_id))
  );

-- QUOTATIONS & OUTCOMES
CREATE POLICY quotations_select ON quotations FOR SELECT
  USING (
    is_business_member(business_id)
    OR is_admin_or_owner()
    OR EXISTS (SELECT 1 FROM purchase_requests pr WHERE pr.id = quotations.request_id AND pr.customer_id = auth.uid())
  );
CREATE POLICY quotations_merchant_write ON quotations FOR INSERT
  WITH CHECK (is_business_member(business_id));
CREATE POLICY quotations_update ON quotations FOR UPDATE
  USING (
    is_business_member(business_id)
    OR is_admin_or_owner()
    OR EXISTS (SELECT 1 FROM purchase_requests pr WHERE pr.id = quotations.request_id AND pr.customer_id = auth.uid())
  );

CREATE POLICY quotation_items_select ON quotation_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM quotations q
      WHERE q.id = quotation_items.quotation_id
        AND (is_business_member(q.business_id) OR is_admin_or_owner() OR EXISTS (
          SELECT 1 FROM purchase_requests pr WHERE pr.id = q.request_id AND pr.customer_id = auth.uid()
        ))
    )
  );
CREATE POLICY quotation_items_merchant_write ON quotation_items FOR ALL
  USING (EXISTS (SELECT 1 FROM quotations q WHERE q.id = quotation_items.quotation_id AND is_business_member(q.business_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM quotations q WHERE q.id = quotation_items.quotation_id AND is_business_member(q.business_id)));

CREATE POLICY outcomes_select ON transaction_outcomes FOR SELECT
  USING (customer_id = auth.uid() OR is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY outcomes_write ON transaction_outcomes FOR ALL
  USING (customer_id = auth.uid() OR is_business_member(business_id) OR is_admin_or_owner())
  WITH CHECK (customer_id = auth.uid() OR is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY reviews_public_read ON reviews FOR SELECT
  USING (is_published = TRUE OR customer_id = auth.uid() OR is_admin_or_owner());
CREATE POLICY reviews_customer_insert ON reviews FOR INSERT
  WITH CHECK (customer_id = auth.uid());

CREATE POLICY complaints_select ON complaints FOR SELECT
  USING (reporter_id = auth.uid() OR is_admin_or_owner());
CREATE POLICY complaints_insert ON complaints FOR INSERT
  WITH CHECK (reporter_id = auth.uid());
CREATE POLICY complaints_admin_update ON complaints FOR UPDATE
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

-- MESSAGING & NOTIFICATIONS
CREATE POLICY conversations_access ON conversations FOR SELECT
  USING (customer_id = auth.uid() OR is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY conversations_insert ON conversations FOR INSERT
  WITH CHECK (customer_id = auth.uid() OR is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY conv_members_access ON conversation_members FOR ALL
  USING (profile_id = auth.uid() OR is_admin_or_owner())
  WITH CHECK (profile_id = auth.uid() OR is_admin_or_owner());

CREATE POLICY messages_access ON messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = messages.conversation_id
        AND (c.customer_id = auth.uid() OR is_business_member(c.business_id) OR is_admin_or_owner())
    )
  );
CREATE POLICY messages_insert ON messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = messages.conversation_id
        AND (c.customer_id = auth.uid() OR is_business_member(c.business_id))
    )
  );

CREATE POLICY notifications_own ON notifications FOR SELECT
  USING (user_id = auth.uid() OR is_admin_or_owner());
CREATE POLICY notifications_own_update ON notifications FOR UPDATE
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY notif_deliveries_admin ON notification_deliveries FOR SELECT
  USING (is_admin_or_owner());

-- BILLING & PLANS
CREATE POLICY plans_public_read ON subscription_plans FOR SELECT USING (is_active = TRUE OR is_admin_or_owner());
CREATE POLICY plans_owner_write ON subscription_plans FOR ALL
  USING (is_owner()) WITH CHECK (is_owner());

CREATE POLICY subscriptions_read ON subscriptions FOR SELECT
  USING (is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY subscriptions_write ON subscriptions FOR ALL
  USING (is_owner() OR is_admin_or_owner()) WITH CHECK (is_owner() OR is_admin_or_owner());

CREATE POLICY billing_records_read ON billing_records FOR SELECT
  USING (is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY billing_records_owner_admin ON billing_records FOR ALL
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

CREATE POLICY payment_records_read ON payment_records FOR SELECT
  USING (is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY payment_records_insert ON payment_records FOR INSERT
  WITH CHECK (is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY payment_records_verify ON payment_records FOR UPDATE
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

CREATE POLICY refunds_read ON refunds FOR SELECT
  USING (is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY refunds_write ON refunds FOR ALL
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

-- AUDIT, SETTINGS, EVENTS
CREATE POLICY audit_logs_read ON audit_logs FOR SELECT
  USING (is_owner() OR (is_admin_or_owner() AND is_sensitive = FALSE));

CREATE POLICY platform_settings_read ON platform_settings FOR SELECT
  USING (is_public = TRUE OR is_owner() OR (is_admin_or_owner() AND is_owner_only = FALSE));
CREATE POLICY platform_settings_owner_write ON platform_settings FOR ALL
  USING (is_owner()) WITH CHECK (is_owner());

CREATE POLICY platform_events_read ON platform_events FOR SELECT
  USING (is_admin_or_owner());
-- 0010_seed_reference_data.sql
-- Non-fake baseline reference data: Uganda locations, configurable categories, and subscription plans

-- 1. Subscription Plans
INSERT INTO subscription_plans (code, name, description, monthly_price_ugx, monthly_lead_allowance, features, sort_order)
VALUES
  (
    'free',
    'Starter (Free)',
    'Pay-per-qualified-lead access for businesses testing DemandBridge.',
    0,
    5,
    '["Up to 5 qualified leads/month", "Standard business profile", "Basic quotation builder", "In-app notifications"]'::jsonb,
    1
  ),
  (
    'growth',
    'Growth Plan',
    'Built for active Ugandan businesses scaling customer acquisition.',
    30000,
    25,
    '["Up to 25 qualified leads/month", "Enhanced verified profile", "Conversion & response analytics", "Priority verification & support", "Advanced lead pipeline"]'::jsonb,
    2
  )
ON CONFLICT (code) DO NOTHING;

-- 2. Initial Configurable Categories (Admin can edit, add, or deactivate any)
INSERT INTO categories (name, slug, description, icon_name, lead_price_ugx, is_active, is_visible_publicly, sort_order)
VALUES
  ('Electronics & Appliances', 'electronics-appliances', 'Laptops, solar inverters, TVs, kitchen appliances, and genuine accessories.', 'Laptop', 3500, TRUE, TRUE, 1),
  ('Construction Materials & Services', 'construction-materials', 'Cement, steel, roofing, plumbing, electrical works, and contracting.', 'HardHat', 5000, TRUE, TRUE, 2),
  ('Agriculture & Agribusiness Supplies', 'agriculture-supplies', 'Seeds, fertilizers, irrigation systems, feeds, and farm equipment.', 'Sprout', 3000, TRUE, TRUE, 3),
  ('Home & Professional Services', 'home-professional-services', 'Repairs, installations, cleaning, security, and maintenance.', 'Wrench', 2500, TRUE, TRUE, 4),
  ('Wholesale & Retail Supply', 'wholesale-retail', 'Bulk consumer goods, packaging, and commercial restocking.', 'Package', 3000, TRUE, TRUE, 5),
  ('Business & Professional Services', 'business-services', 'Accounting, legal, printing, branding, IT support, and consulting.', 'Briefcase', 4000, TRUE, TRUE, 6),
  ('Events & Hospitality', 'events-hospitality', 'Catering, tents, sound systems, venues, and event management.', 'Calendar', 3000, TRUE, TRUE, 7),
  ('Transport & Logistics', 'transport-logistics', 'Cargo delivery, moving services, fleet hire, and clearing.', 'Truck', 3500, TRUE, TRUE, 8),
  ('Office & Industrial Supplies', 'office-industrial', 'Furniture, stationery, safety gear, and industrial consumables.', 'Building2', 3500, TRUE, TRUE, 9)
ON CONFLICT (slug) DO NOTHING;

-- 3. Uganda Reference Locations (Honest initial coverage: available_for_registration)
INSERT INTO locations (name, slug, level, region_name, coverage_status, sort_order)
VALUES
  ('Kampala', 'kampala', 'district', 'Central', 'available_for_registration', 1),
  ('Wakiso', 'wakiso', 'district', 'Central', 'available_for_registration', 2),
  ('Mukono', 'mukono', 'district', 'Central', 'available_for_registration', 3),
  ('Entebbe', 'entebbe', 'city_area', 'Central', 'available_for_registration', 4),
  ('Jinja', 'jinja', 'district', 'Eastern', 'available_for_registration', 5),
  ('Mbale', 'mbale', 'district', 'Eastern', 'available_for_registration', 6),
  ('Mbarara', 'mbarara', 'district', 'Western', 'available_for_registration', 7),
  ('Fort Portal', 'fort-portal', 'district', 'Western', 'available_for_registration', 8),
  ('Gulu', 'gulu', 'district', 'Northern', 'available_for_registration', 9),
  ('Lira', 'lira', 'district', 'Northern', 'available_for_registration', 10),
  ('Arua', 'arua', 'district', 'Northern', 'available_for_registration', 11),
  ('Masaka', 'masaka', 'district', 'Central', 'available_for_registration', 12),
  ('Hoima', 'hoima', 'district', 'Western', 'available_for_registration', 13),
  ('Soroti', 'soroti', 'district', 'Eastern', 'available_for_registration', 14),
  ('Kabale', 'kabale', 'district', 'Western', 'available_for_registration', 15)
ON CONFLICT (slug) DO NOTHING;

-- 4. Default Platform Settings
INSERT INTO platform_settings (key, value, is_public, is_owner_only, description)
VALUES
  ('default_max_matches', '5'::jsonb, FALSE, FALSE, 'Default maximum number of merchants matched per request'),
  ('default_lead_price_ugx', '3000'::jsonb, FALSE, TRUE, 'Fallback pay-per-qualified-lead price in UGX'),
  ('payment_instructions', '{"mtn_momo": "Merchant Code: Pending Setup", "airtel_money": "Merchant Code: Pending Setup", "note": "Include your invoice reference when paying."}'::jsonb, TRUE, TRUE, 'Public payment reconciliation instructions')
ON CONFLICT (key) DO NOTHING;
-- 0011_fix_rls_recursion.sql
-- Break circular RLS dependency between purchase_requests and leads/quotations
-- using SECURITY DEFINER helper functions.

CREATE OR REPLACE FUNCTION is_request_owner(target_request_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.purchase_requests
    WHERE id = target_request_id
      AND customer_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION has_lead_for_request(target_request_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.leads l
    WHERE l.request_id = target_request_id
      AND public.is_business_member(l.business_id)
  );
$$;

-- Replace purchase_requests SELECT policy
DROP POLICY IF EXISTS requests_select ON purchase_requests;
CREATE POLICY requests_select ON purchase_requests FOR SELECT
  USING (
    customer_id = auth.uid()
    OR is_admin_or_owner()
    OR has_lead_for_request(id)
  );

-- Replace request_attributes policies
DROP POLICY IF EXISTS req_attrs_select ON request_attributes;
CREATE POLICY req_attrs_select ON request_attributes FOR SELECT
  USING (
    is_request_owner(request_id)
    OR is_admin_or_owner()
    OR has_lead_for_request(request_id)
  );

DROP POLICY IF EXISTS req_attrs_insert_own ON request_attributes;
CREATE POLICY req_attrs_insert_own ON request_attributes FOR INSERT
  WITH CHECK (is_request_owner(request_id));

-- Replace request_attachments policies
DROP POLICY IF EXISTS req_attach_select ON request_attachments;
CREATE POLICY req_attach_select ON request_attachments FOR SELECT
  USING (
    is_request_owner(request_id)
    OR is_admin_or_owner()
    OR has_lead_for_request(request_id)
  );

DROP POLICY IF EXISTS req_attach_insert_own ON request_attachments;
CREATE POLICY req_attach_insert_own ON request_attachments FOR INSERT
  WITH CHECK (is_request_owner(request_id));

-- Replace leads SELECT policy
DROP POLICY IF EXISTS leads_select ON leads;
CREATE POLICY leads_select ON leads FOR SELECT
  USING (
    is_business_member(business_id)
    OR is_admin_or_owner()
    OR is_request_owner(request_id)
  );

-- Replace quotations SELECT & UPDATE policies
DROP POLICY IF EXISTS quotations_select ON quotations;
CREATE POLICY quotations_select ON quotations FOR SELECT
  USING (
    is_business_member(business_id)
    OR is_admin_or_owner()
    OR is_request_owner(request_id)
  );

DROP POLICY IF EXISTS quotations_update ON quotations;
CREATE POLICY quotations_update ON quotations FOR UPDATE
  USING (
    is_business_member(business_id)
    OR is_admin_or_owner()
    OR is_request_owner(request_id)
  );

-- Replace quotation_items SELECT policy
DROP POLICY IF EXISTS quotation_items_select ON quotation_items;
CREATE POLICY quotation_items_select ON quotation_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM quotations q
      WHERE q.id = quotation_items.quotation_id
        AND (is_business_member(q.business_id) OR is_admin_or_owner() OR is_request_owner(q.request_id))
    )
  );
