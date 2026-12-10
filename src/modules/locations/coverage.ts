import { createAdminClient } from "@/lib/supabase/admin";
import type { CoverageStatus } from "@/types/database";

/**
 * Recomputes a district's honest coverage_status based on the real count
 * of verified, active businesses serving that district.
 */
export async function recomputeLocationCoverage(locationId: string): Promise<CoverageStatus> {
  const admin = createAdminClient();

  const { data: areas } = await admin
    .from("business_service_areas")
    .select("business_id, businesses!inner(status, verification_status, deleted_at)")
    .eq("location_id", locationId);

  const verifiedActiveCount = (areas ?? []).filter((row) => {
    const biz = Array.isArray(row.businesses) ? row.businesses[0] : row.businesses;
    const b = biz as { status?: string; verification_status?: string; deleted_at?: string | null } | null;
    return b && b.status === "active" && b.verification_status === "verified" && !b.deleted_at;
  }).length;

  let nextStatus: CoverageStatus = "available_for_registration";
  if (verifiedActiveCount >= 3) {
    nextStatus = "active_network";
  } else if (verifiedActiveCount >= 1) {
    nextStatus = "limited_coverage";
  }

  await admin
    .from("locations")
    .update({ coverage_status: nextStatus })
    .eq("id", locationId)
    .neq("coverage_status", "temporarily_unavailable");

  return nextStatus;
}

export async function recomputeCoverageForBusiness(businessId: string): Promise<void> {
  const admin = createAdminClient();
  const { data: areas } = await admin
    .from("business_service_areas")
    .select("location_id")
    .eq("business_id", businessId);

  for (const a of areas ?? []) {
    await recomputeLocationCoverage(a.location_id);
  }
}
