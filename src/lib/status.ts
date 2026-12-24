import type { BadgeTone } from "@/components/ui/Badge";

export interface StatusMeta {
  label: string;
  tone: BadgeTone;
}

export function formatStatusLabel(raw: string | null | undefined): string {
  if (!raw) return "Unknown";
  return raw
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

const REQUEST_STATUS_MAP: Record<string, StatusMeta> = {
  draft: { label: "Draft", tone: "neutral" },
  pending_verification: { label: "Awaiting Matching", tone: "neutral" },
  verified: { label: "Ready to Match", tone: "info" },
  matching: { label: "Matching", tone: "info" },
  matched: { label: "Businesses Notified", tone: "info" },
  partially_fulfilled: { label: "Partially Matched", tone: "warning" },
  no_available_suppliers: { label: "In Sourcing Queue", tone: "warning" },
  offers_received: { label: "Offers Received", tone: "success" },
  selected: { label: "Seller Selected", tone: "success" },
  fulfilled: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
  expired: { label: "Expired", tone: "neutral" },
};

export function getRequestStatusMeta(status: string): StatusMeta {
  return REQUEST_STATUS_MAP[status] ?? { label: formatStatusLabel(status), tone: "neutral" };
}

const QUOTATION_STATUS_MAP: Record<string, StatusMeta> = {
  draft: { label: "Draft", tone: "neutral" },
  submitted: { label: "Offer Open", tone: "info" },
  viewed: { label: "Viewed", tone: "info" },
  shortlisted: { label: "Shortlisted", tone: "gold" },
  selected: { label: "Selected", tone: "success" },
  rejected: { label: "Not Selected", tone: "neutral" },
  withdrawn: { label: "Withdrawn", tone: "danger" },
  expired: { label: "Expired", tone: "neutral" },
};

export function getQuotationStatusMeta(status: string): StatusMeta {
  return QUOTATION_STATUS_MAP[status] ?? { label: formatStatusLabel(status), tone: "neutral" };
}

const ORDER_STATUS_MAP: Record<string, StatusMeta> = {
  confirmed: { label: "Confirmed", tone: "info" },
  scheduled: { label: "Scheduled", tone: "info" },
  in_progress: { label: "Preparing Order", tone: "info" },
  ready_for_pickup: { label: "Ready for Pickup", tone: "gold" },
  out_for_delivery: { label: "Out for Delivery", tone: "gold" },
  delivered: { label: "Delivered", tone: "success" },
  completed: { label: "Completed", tone: "success" },
  disputed: { label: "Disputed", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export function getOrderStatusMeta(status: string): StatusMeta {
  return ORDER_STATUS_MAP[status] ?? { label: formatStatusLabel(status), tone: "neutral" };
}

const LEAD_STATUS_MAP: Record<string, StatusMeta> = {
  new: { label: "New", tone: "gold" },
  reviewing: { label: "Reviewing", tone: "info" },
  accepted: { label: "Accepted", tone: "info" },
  preparing_quote: { label: "Preparing Quote", tone: "info" },
  quoted: { label: "Quoted", tone: "info" },
  contacted: { label: "Contacted", tone: "info" },
  customer_reviewing: { label: "Customer Reviewing", tone: "gold" },
  follow_up_required: { label: "Follow-Up Needed", tone: "warning" },
  won: { label: "Won", tone: "success" },
  lost: { label: "Lost", tone: "danger" },
  declined: { label: "Declined", tone: "neutral" },
  expired: { label: "Expired", tone: "neutral" },
};

export function getLeadStatusMeta(status: string): StatusMeta {
  return LEAD_STATUS_MAP[status] ?? { label: formatStatusLabel(status), tone: "neutral" };
}

const VERIFICATION_STATUS_MAP: Record<string, StatusMeta> = {
  unverified: { label: "Unverified", tone: "neutral" },
  pending_review: { label: "Pending Review", tone: "warning" },
  verified: { label: "Verified", tone: "success" },
  rejected: { label: "Needs Changes", tone: "danger" },
};

export function getVerificationStatusMeta(status: string): StatusMeta {
  return VERIFICATION_STATUS_MAP[status] ?? { label: formatStatusLabel(status), tone: "neutral" };
}

const BUSINESS_STATUS_MAP: Record<string, StatusMeta> = {
  pending: { label: "Pending", tone: "warning" },
  active: { label: "Active", tone: "success" },
  suspended: { label: "Suspended", tone: "danger" },
  inactive: { label: "Inactive", tone: "neutral" },
};

export function getBusinessStatusMeta(status: string): StatusMeta {
  return BUSINESS_STATUS_MAP[status] ?? { label: formatStatusLabel(status), tone: "neutral" };
}

const PAYMENT_STATUS_MAP: Record<string, StatusMeta> = {
  pending: { label: "Pending", tone: "warning" },
  pending_verification: { label: "Pending Verification", tone: "warning" },
  invoiced: { label: "Invoiced", tone: "info" },
  paid: { label: "Paid", tone: "success" },
  completed: { label: "Completed", tone: "success" },
  verified: { label: "Verified", tone: "success" },
  held_in_escrow: { label: "In Escrow", tone: "info" },
  released_to_merchant: { label: "Released", tone: "success" },
  disputed: { label: "Disputed", tone: "danger" },
  refunded: { label: "Refunded", tone: "info" },
  failed: { label: "Failed", tone: "danger" },
  rejected: { label: "Rejected", tone: "danger" },
};

export function getPaymentStatusMeta(status: string): StatusMeta {
  return PAYMENT_STATUS_MAP[status] ?? { label: formatStatusLabel(status), tone: "neutral" };
}

const COVERAGE_STATUS_MAP: Record<string, StatusMeta> = {
  available_for_registration: { label: "Open for Registration", tone: "neutral" },
  limited_coverage: { label: "Limited Coverage", tone: "warning" },
  active_network: { label: "Active Network", tone: "success" },
  temporarily_unavailable: { label: "Temporarily Unavailable", tone: "danger" },
};

export function getCoverageStatusMeta(status: string): StatusMeta {
  return COVERAGE_STATUS_MAP[status] ?? { label: formatStatusLabel(status), tone: "neutral" };
}

const URGENCY_MAP: Record<string, StatusMeta> = {
  low: { label: "Low", tone: "neutral" },
  normal: { label: "Normal", tone: "info" },
  high: { label: "High", tone: "warning" },
  urgent: { label: "Urgent", tone: "danger" },
};

export function getUrgencyMeta(urgency: string | null | undefined): StatusMeta {
  if (!urgency) return { label: "Normal", tone: "neutral" };
  return URGENCY_MAP[urgency] ?? { label: formatStatusLabel(urgency), tone: "neutral" };
}
