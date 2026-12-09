import type { RequestType } from "@/types/database";

export interface MatchingRequestInput {
  id: string;
  request_type: RequestType;
  category_id: string;
  subcategory_id: string | null;
  location_id: string;
  title: string;
  description: string;
  budget_max_ugx: number | null;
  requires_merchant_verification: boolean;
}

export interface MatchingCandidateBusiness {
  id: string;
  name: string;
  status: string;
  verification_status: string;
  is_accepting_leads: boolean;
  covers_all_uganda: boolean;
  response_rate: number;
  last_active_at: string | null;
  category_ids: string[];
  service_location_ids: string[];
  capabilities: Array<{
    capability_type: string;
    title: string;
    keywords: string[];
    min_order_ugx: number | null;
    max_order_ugx: number | null;
    is_available: boolean;
  }>;
  avg_rating: number | null;
  review_count: number;
  already_matched: boolean;
  eligible_for_leads: boolean;
}

export interface MatchScoreResult {
  businessId: string;
  score: number;
  breakdown: {
    category: number;
    capability: number;
    location: number;
    budget: number;
    reliability: number;
    feedback: number;
  };
  reasons: string[];
}

/**
 * Pure, deterministic rules-based matching engine for DemandBridge v1.
 * Filters eligible merchants and ranks them on a 0-100 scale.
 */
export function evaluateAndRankMatches(
  request: MatchingRequestInput,
  candidates: MatchingCandidateBusiness[],
  maxMatches: number = 5,
  minScore: number = 25
): MatchScoreResult[] {
  const requestTokens = tokenize(`${request.title} ${request.description}`);

  const results: MatchScoreResult[] = [];

  for (const biz of candidates) {
    // Hard eligibility filters
    if (biz.already_matched) continue;
    if (biz.status !== "active") continue;
    if (!biz.is_accepting_leads) continue;
    if (!biz.eligible_for_leads) continue;
    if (request.requires_merchant_verification && biz.verification_status !== "verified") continue;

    const supportsCategory =
      biz.category_ids.includes(request.category_id) ||
      (request.subcategory_id ? biz.category_ids.includes(request.subcategory_id) : false);
    if (!supportsCategory) continue;

    const servesLocation =
      biz.covers_all_uganda || biz.service_location_ids.includes(request.location_id);
    if (!servesLocation) continue;

    // 1. Category & Subcategory relevance (max 25)
    let categoryScore = 15;
    const reasons: string[] = ["Supports requested category"];
    if (request.subcategory_id && biz.category_ids.includes(request.subcategory_id)) {
      categoryScore = 25;
      reasons.push("Exact subcategory match");
    }

    // 2. Capability & specification compatibility (max 25)
    let capabilityScore = 0;
    const availableCaps = biz.capabilities.filter((c) => c.is_available);
    const typeMatches = availableCaps.filter((c) => c.capability_type === request.request_type);
    if (typeMatches.length > 0) {
      capabilityScore += 10;
      reasons.push(`Offers ${request.request_type} fulfilment`);
    }
    const keywordMatches = availableCaps.some((cap) => {
      const capTokens = new Set([
        ...tokenize(cap.title),
        ...cap.keywords.flatMap((k) => tokenize(k)),
      ]);
      return requestTokens.some((t) => capTokens.has(t));
    });
    if (keywordMatches) {
      capabilityScore += 15;
      reasons.push("Matching product/service keywords");
    }

    // 3. Location specificity (max 20)
    const locationScore = biz.service_location_ids.includes(request.location_id) ? 20 : 12;
    reasons.push(
      biz.service_location_ids.includes(request.location_id)
        ? "Direct district coverage"
        : "Nationwide Uganda coverage"
    );

    // 4. Budget compatibility (max 10)
    let budgetScore = 10;
    if (request.budget_max_ugx !== null && availableCaps.length > 0) {
      const anyWithinBudget = availableCaps.some(
        (c) => c.min_order_ugx === null || c.min_order_ugx <= request.budget_max_ugx!
      );
      if (!anyWithinBudget) budgetScore = 2;
    }

    // 5. Response reliability & freshness (max 15)
    const ratePts = Math.round((Math.min(100, Math.max(0, biz.response_rate)) / 100) * 10);
    const isFresh =
      biz.last_active_at !== null &&
      Date.now() - new Date(biz.last_active_at).getTime() <= 14 * 24 * 60 * 60 * 1000;
    const reliabilityScore = ratePts + (isFresh ? 5 : 0);

    // 6. Verified feedback bonus when >= 3 reviews exist (max 5)
    let feedbackScore = 0;
    if (biz.review_count >= 3 && biz.avg_rating !== null) {
      feedbackScore = Math.round((Math.min(5, Math.max(0, biz.avg_rating)) / 5) * 5);
      reasons.push(`Verified rating ${biz.avg_rating.toFixed(1)}/5`);
    }

    const totalScore =
      categoryScore +
      capabilityScore +
      locationScore +
      budgetScore +
      reliabilityScore +
      feedbackScore;

    if (totalScore < minScore) continue;

    results.push({
      businessId: biz.id,
      score: totalScore,
      breakdown: {
        category: categoryScore,
        capability: capabilityScore,
        location: locationScore,
        budget: budgetScore,
        reliability: reliabilityScore,
        feedback: feedbackScore,
      },
      reasons,
    });
  }

  return results
    .sort((a, b) => b.score - a.score || a.businessId.localeCompare(b.businessId))
    .slice(0, maxMatches);
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}
