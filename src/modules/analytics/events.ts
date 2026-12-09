import { createAdminClient } from "@/lib/supabase/admin";

export type PlatformEventName =
  | "REQUEST_CREATED"
  | "REQUEST_VERIFIED"
  | "MATCH_GENERATED"
  | "LEAD_DELIVERED"
  | "LEAD_ACCEPTED"
  | "LEAD_DECLINED"
  | "CUSTOMER_CONTACTED"
  | "OFFER_SUBMITTED"
  | "OFFER_SELECTED"
  | "PURCHASE_CONFIRMED"
  | "PURCHASE_FAILED"
  | "REQUEST_EXPIRED"
  | "BILLING_CHARGED"
  | "PAYMENT_CONFIRMED";

export async function trackPlatformEvent(params: {
  eventName: PlatformEventName;
  actorId?: string | null;
  requestId?: string | null;
  businessId?: string | null;
  categoryId?: string | null;
  locationId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  await admin.from("platform_events").insert({
    event_name: params.eventName,
    actor_id: params.actorId ?? null,
    request_id: params.requestId ?? null,
    business_id: params.businessId ?? null,
    category_id: params.categoryId ?? null,
    location_id: params.locationId ?? null,
    metadata: params.metadata ?? {},
  });
}
