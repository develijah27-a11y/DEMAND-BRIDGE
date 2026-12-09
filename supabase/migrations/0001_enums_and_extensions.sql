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
