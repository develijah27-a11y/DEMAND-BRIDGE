import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateAndRankMatches, type MatchingCandidateBusiness } from "./engine";
import { trackPlatformEvent } from "@/modules/analytics/events";
import { notify } from "@/modules/notifications/service";
import type { RequestType } from "@/types/database";

/**
 * Executes rules-based matching for a verified purchase_request,
 * writes matches + leads + lead_events, and notifies matched merchants.
 */
export async function runMatchingForRequest(requestId: string): Promise<{
  matchedCount: number;
  businessIds: string[];
}> {
  const admin = createAdminClient();

  const { data: req, error: reqErr } = await admin
    .from("purchase_requests")
    .select("id, customer_id, request_type, category_id, subcategory_id, location_id, title, description, budget_max_ugx, status")
    .eq("id", requestId)
    .single();

  if (reqErr || !req) {
    throw new Error("Purchase request not found for matching.");
  }

  const { data: category } = await admin
    .from("categories")
    .select("id, lead_price_ugx, max_matches_per_request, requires_merchant_verification, matching_config")
    .eq("id", req.category_id)
    .single();

  const maxMatches = category?.max_matches_per_request ?? 5;
  const leadFee = category?.lead_price_ugx ?? 3000;
  const minScore = Number((category?.matching_config as { min_score?: number } | null)?.min_score ?? 25);

  // Load candidate active businesses + their categories, areas, capabilities, existing matches
  const [
    { data: businesses },
    { data: bizCats },
    { data: bizAreas },
    { data: bizCaps },
    { data: existingMatches },
    { data: reviews },
  ] = await Promise.all([
    admin
      .from("businesses")
      .select("id, owner_profile_id, name, status, verification_status, is_accepting_leads, covers_all_uganda, response_rate, last_active_at")
      .eq("status", "active")
      .eq("is_accepting_leads", true)
      .is("deleted_at", null),
    admin.from("business_categories").select("business_id, category_id"),
    admin.from("business_service_areas").select("business_id, location_id"),
    admin
      .from("business_capabilities")
      .select("business_id, capability_type, title, keywords, min_order_ugx, max_order_ugx, is_available")
      .eq("is_available", true),
    admin.from("matches").select("business_id").eq("request_id", requestId),
    admin.from("reviews").select("business_id, rating").eq("is_published", true),
  ]);

  const alreadyMatchedSet = new Set((existingMatches ?? []).map((m) => m.business_id));

  const candidates: MatchingCandidateBusiness[] = (businesses ?? []).map((b) => {
    const bizReviews = (reviews ?? []).filter((r) => r.business_id === b.id);
    const avgRating =
      bizReviews.length > 0
        ? bizReviews.reduce((acc, r) => acc + r.rating, 0) / bizReviews.length
        : null;

    return {
      id: b.id,
      name: b.name,
      status: b.status,
      verification_status: b.verification_status,
      is_accepting_leads: b.is_accepting_leads,
      covers_all_uganda: b.covers_all_uganda,
      response_rate: Number(b.response_rate ?? 0),
      last_active_at: b.last_active_at,
      category_ids: (bizCats ?? []).filter((c) => c.business_id === b.id).map((c) => c.category_id),
      service_location_ids: (bizAreas ?? [])
        .filter((a) => a.business_id === b.id)
        .map((a) => a.location_id),
      capabilities: (bizCaps ?? [])
        .filter((c) => c.business_id === b.id)
        .map((c) => ({
          capability_type: c.capability_type,
          title: c.title,
          keywords: c.keywords ?? [],
          min_order_ugx: c.min_order_ugx,
          max_order_ugx: c.max_order_ugx,
          is_available: c.is_available,
        })),
      avg_rating: avgRating,
      review_count: bizReviews.length,
      already_matched: alreadyMatchedSet.has(b.id),
      eligible_for_leads: true,
    };
  });

  const ranked = evaluateAndRankMatches(
    {
      id: req.id,
      request_type: req.request_type as RequestType,
      category_id: req.category_id,
      subcategory_id: req.subcategory_id,
      location_id: req.location_id,
      title: req.title,
      description: req.description,
      budget_max_ugx: req.budget_max_ugx,
      requires_merchant_verification: category?.requires_merchant_verification ?? true,
    },
    candidates,
    maxMatches,
    minScore
  );

  if (ranked.length === 0) {
    await admin
      .from("purchase_requests")
      .update({ status: "no_available_suppliers" })
      .eq("id", requestId);

    // Notify admins & owners about unfulfilled demand so they can source suppliers
    const { data: admins } = await admin
      .from("profiles")
      .select("id")
      .in("role", ["admin", "owner"])
      .eq("is_active", true);

    for (const adm of admins ?? []) {
      await notify({
        userId: adm.id,
        eventType: "UNFULFILLED_DEMAND",
        title: "Unfulfilled request: no available suppliers",
        body: `Request "${req.title}" has 0 eligible verified businesses in this category/district.`,
        actionUrl: `/admin/requests/${requestId}`,
      });
    }

    await trackPlatformEvent({
      eventName: "MATCH_GENERATED",
      requestId,
      categoryId: req.category_id,
      locationId: req.location_id,
      metadata: { matched_count: 0, status: "no_available_suppliers" },
    });

    return { matchedCount: 0, businessIds: [] };
  }

  const matchedIds: string[] = [];

  for (const item of ranked) {
    const { data: matchRow, error: matchErr } = await admin
      .from("matches")
      .insert({
        request_id: requestId,
        business_id: item.businessId,
        score: item.score,
        score_breakdown: item.breakdown,
        match_reasons: item.reasons,
      })
      .select("id")
      .single();

    if (matchErr || !matchRow) continue;

    const { data: leadRow, error: leadErr } = await admin
      .from("leads")
      .insert({
        match_id: matchRow.id,
        request_id: requestId,
        business_id: item.businessId,
        status: "new",
        lead_fee_ugx: leadFee,
        is_billable: true,
      })
      .select("id")
      .single();

    if (leadErr || !leadRow) continue;

    await admin.from("lead_events").insert({
      lead_id: leadRow.id,
      to_status: "new",
      note: "Lead generated by DemandBridge matching engine",
      metadata: { score: item.score },
    });

    matchedIds.push(item.businessId);

    const bizOwner = (businesses ?? []).find((b) => b.id === item.businessId)?.owner_profile_id;
    if (bizOwner) {
      await notify({
        userId: bizOwner,
        eventType: "OPPORTUNITY_DELIVERED",
        title: "New matched customer opportunity",
        body: `A new request "${req.title}" matches your business capabilities.`,
        actionUrl: `/app/business/opportunities/${leadRow.id}`,
      });
    }

    await trackPlatformEvent({
      eventName: "LEAD_DELIVERED",
      requestId,
      businessId: item.businessId,
      categoryId: req.category_id,
      locationId: req.location_id,
      metadata: { score: item.score },
    });
  }

  const nextRequestStatus =
    matchedIds.length === 0
      ? "no_available_suppliers"
      : matchedIds.length < Math.min(3, maxMatches)
        ? "partially_fulfilled"
        : "matched";

  await admin
    .from("purchase_requests")
    .update({ status: nextRequestStatus })
    .eq("id", requestId);

  await trackPlatformEvent({
    eventName: "MATCH_GENERATED",
    requestId,
    categoryId: req.category_id,
    locationId: req.location_id,
    metadata: { matched_count: matchedIds.length },
  });

  return { matchedCount: matchedIds.length, businessIds: matchedIds };
}
