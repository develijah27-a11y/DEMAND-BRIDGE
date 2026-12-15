import { createAdminClient } from "@/lib/supabase/admin";

export interface BusinessTrustStats {
  avgRating: number | null;
  reviewCount: number;
  confirmedSales: number;
}

export async function getBusinessTrustStats(
  businessIds: string[]
): Promise<Record<string, BusinessTrustStats>> {
  const unique = Array.from(new Set(businessIds.filter(Boolean)));
  const result: Record<string, BusinessTrustStats> = {};
  for (const id of unique) {
    result[id] = { avgRating: null, reviewCount: 0, confirmedSales: 0 };
  }
  if (unique.length === 0) return result;

  const admin = createAdminClient();
  const [{ data: reviews }, { data: sales }] = await Promise.all([
    admin
      .from("reviews")
      .select("business_id, rating")
      .in("business_id", unique)
      .eq("is_published", true),
    admin
      .from("transaction_outcomes")
      .select("business_id")
      .in("business_id", unique)
      .eq("status", "confirmed_sale"),
  ]);

  const totals: Record<string, { sum: number; count: number }> = {};
  for (const r of reviews ?? []) {
    if (!totals[r.business_id]) totals[r.business_id] = { sum: 0, count: 0 };
    totals[r.business_id].sum += Number(r.rating);
    totals[r.business_id].count += 1;
  }

  for (const [id, t] of Object.entries(totals)) {
    if (result[id] && t.count > 0) {
      result[id].reviewCount = t.count;
      result[id].avgRating = Math.round((t.sum / t.count) * 10) / 10;
    }
  }

  for (const s of sales ?? []) {
    if (result[s.business_id]) {
      result[s.business_id].confirmedSales += 1;
    }
  }

  return result;
}
