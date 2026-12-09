import { describe, it, expect } from "vitest";
import { evaluateAndRankMatches, type MatchingCandidateBusiness, type MatchingRequestInput } from "./engine";

const baseRequest: MatchingRequestInput = {
  id: "req-1",
  request_type: "product",
  category_id: "cat-solar",
  subcategory_id: "sub-inverters",
  location_id: "loc-wakiso",
  title: "5kVA Solar Inverter",
  description: "Need a hybrid solar inverter with lithium battery support in Wakiso",
  budget_max_ugx: 5000000,
  requires_merchant_verification: true,
};

function makeBiz(overrides: Partial<MatchingCandidateBusiness>): MatchingCandidateBusiness {
  return {
    id: "biz-default",
    name: "Test Solar Ltd",
    status: "active",
    verification_status: "verified",
    is_accepting_leads: true,
    covers_all_uganda: false,
    response_rate: 80,
    last_active_at: new Date().toISOString(),
    category_ids: ["cat-solar"],
    service_location_ids: ["loc-wakiso"],
    capabilities: [
      {
        capability_type: "product",
        title: "Solar Inverter Systems",
        keywords: ["solar", "inverter", "lithium"],
        min_order_ugx: 1000000,
        max_order_ugx: 20000000,
        is_available: true,
      },
    ],
    avg_rating: 4.5,
    review_count: 5,
    already_matched: false,
    eligible_for_leads: true,
    ...overrides,
  };
}

describe("evaluateAndRankMatches", () => {
  it("excludes unverified, paused, already-matched, and out-of-area merchants", () => {
    const candidates: MatchingCandidateBusiness[] = [
      makeBiz({ id: "biz-unverified", verification_status: "pending_review" }),
      makeBiz({ id: "biz-paused", status: "paused" }),
      makeBiz({ id: "biz-duplicate", already_matched: true }),
      makeBiz({ id: "biz-wrong-loc", service_location_ids: ["loc-gulu"], covers_all_uganda: false }),
      makeBiz({ id: "biz-valid" }),
    ];

    const res = evaluateAndRankMatches(baseRequest, candidates, 5);
    expect(res).toHaveLength(1);
    expect(res[0].businessId).toBe("biz-valid");
  });

  it("ranks exact subcategory + direct district higher than national fallback", () => {
    const candidates: MatchingCandidateBusiness[] = [
      makeBiz({
        id: "biz-national",
        covers_all_uganda: true,
        service_location_ids: [],
        category_ids: ["cat-solar"],
      }),
      makeBiz({
        id: "biz-exact",
        category_ids: ["cat-solar", "sub-inverters"],
        service_location_ids: ["loc-wakiso"],
      }),
    ];

    const res = evaluateAndRankMatches(baseRequest, candidates, 5);
    expect(res).toHaveLength(2);
    expect(res[0].businessId).toBe("biz-exact");
    expect(res[0].score).toBeGreaterThan(res[1].score);
  });

  it("caps distribution at maxMatches", () => {
    const candidates = Array.from({ length: 10 }, (_, i) =>
      makeBiz({ id: `biz-${i}` })
    );
    const res = evaluateAndRankMatches(baseRequest, candidates, 5);
    expect(res).toHaveLength(5);
  });
});
