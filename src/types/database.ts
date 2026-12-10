export type UserRole = "customer" | "merchant" | "admin" | "owner";
export type BusinessStatus = "pending" | "active" | "paused" | "suspended" | "archived";
export type VerificationStatus = "unverified" | "pending_review" | "verified" | "rejected";
export type CoverageStatus =
  | "available_for_registration"
  | "limited_coverage"
  | "active_network"
  | "temporarily_unavailable";
export type RequestType = "product" | "service" | "procurement";
export type RequestUrgency = "low" | "normal" | "high" | "urgent";
export type RequestStatus =
  | "draft"
  | "pending_verification"
  | "verified"
  | "matching"
  | "matched"
  | "partially_fulfilled"
  | "no_available_suppliers"
  | "offers_received"
  | "selected"
  | "fulfilled"
  | "cancelled"
  | "expired";
export type LeadStatus =
  | "new"
  | "reviewing"
  | "accepted"
  | "preparing_quote"
  | "declined"
  | "contacted"
  | "quoted"
  | "customer_reviewing"
  | "follow_up_required"
  | "won"
  | "lost";
export type LostReasonCode =
  | "price_too_high"
  | "out_of_stock"
  | "location_mismatch"
  | "customer_unresponsive"
  | "competitor_chosen"
  | "timeline_mismatch"
  | "invalid_request"
  | "other";
export type QuotationStatus =
  | "draft"
  | "submitted"
  | "viewed"
  | "shortlisted"
  | "selected"
  | "rejected"
  | "expired"
  | "withdrawn";

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  email: string | null;
  phone: string | null;
  phone_verified_at: string | null;
  email_verified_at: string | null;
  avatar_url: string | null;
  default_location_id: string | null;
  privacy_settings: {
    allow_contact_sharing?: boolean;
    marketing_opt_in?: boolean;
  };
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  icon_name: string | null;
  is_active: boolean;
  is_visible_publicly: boolean;
  lead_price_ugx: number;
  max_matches_per_request: number;
  requires_merchant_verification: boolean;
  sort_order: number;
}

export interface Location {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  level: "country" | "region" | "district" | "city_area";
  region_name: string | null;
  coverage_status: CoverageStatus;
  is_active: boolean;
  sort_order: number;
}

export interface Business {
  id: string;
  owner_profile_id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
  primary_phone: string | null;
  whatsapp_phone: string | null;
  business_email: string | null;
  website_url: string | null;
  headquarters_location_id: string | null;
  physical_address: string | null;
  verification_status: VerificationStatus;
  status: BusinessStatus;
  is_accepting_leads: boolean;
  covers_all_uganda: boolean;
  response_rate: number;
  avg_response_minutes: number | null;
  last_active_at: string | null;
  created_at: string;
}

export interface PurchaseRequest {
  id: string;
  customer_id: string;
  request_type: RequestType;
  category_id: string;
  subcategory_id: string | null;
  location_id: string;
  title: string;
  description: string;
  budget_min_ugx: number | null;
  budget_max_ugx: number | null;
  currency: string;
  quantity: number | null;
  quantity_unit: string | null;
  deadline_date: string | null;
  urgency: RequestUrgency;
  status: RequestStatus;
  contact_name: string;
  contact_phone: string | null;
  contact_email: string | null;
  consent_to_share_contact: boolean;
  contact_verified_at: string | null;
  expires_at: string | null;
  created_at: string;
}
