"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertRole } from "@/modules/auth/session";
import { toActionError, AppError, type ActionResult } from "@/lib/errors";
import { writeAuditLog } from "@/modules/audit/logger";
import { notify } from "@/modules/notifications/service";
import { recomputeCoverageForBusiness } from "@/modules/locations/coverage";
import type { CoverageStatus, VerificationStatus } from "@/types/database";

export async function verifyBusinessAction(params: {
  businessId: string;
  decision: "verified" | "rejected";
  notes?: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    const verifStatus: VerificationStatus = params.decision;
    const bizStatus = params.decision === "verified" ? "active" : "pending";

    const { data: biz, error } = await admin
      .from("businesses")
      .update({
        verification_status: verifStatus,
        status: bizStatus,
        verification_notes: params.notes ?? null,
        verified_at: params.decision === "verified" ? new Date().toISOString() : null,
        verified_by: auth.userId,
      })
      .eq("id", params.businessId)
      .select("owner_profile_id, name")
      .single();

    if (error || !biz) throw new AppError(error?.message || "Business not found.", "DB_ERROR", 500);

    await recomputeCoverageForBusiness(params.businessId);

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: `BUSINESS_${params.decision.toUpperCase()}`,
      entityType: "businesses",
      entityId: params.businessId,
      details: { notes: params.notes },
    });

    await notify({
      userId: biz.owner_profile_id,
      eventType: "BUSINESS_VERIFICATION_UPDATED",
      title:
        params.decision === "verified"
          ? `${biz.name} is now verified`
          : `Verification update for ${biz.name}`,
      body:
        params.decision === "verified"
          ? "Your business is verified and active to receive matched customer opportunities."
          : params.notes || "Please review your verification details and resubmit.",
      actionUrl: "/app/business",
    });

    revalidatePath("/admin/verification");
    revalidatePath("/admin/businesses");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function upsertCategoryAction(params: {
  name: string;
  slug: string;
  description?: string;
  lead_price_ugx: number;
  is_active: boolean;
  is_visible_publicly: boolean;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    const { error } = await admin.from("categories").upsert(
      {
        name: params.name,
        slug: params.slug,
        description: params.description ?? null,
        lead_price_ugx: params.lead_price_ugx,
        is_active: params.is_active,
        is_visible_publicly: params.is_visible_publicly,
      },
      { onConflict: "slug" }
    );

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: "CATEGORY_UPSERTED",
      entityType: "categories",
      details: { slug: params.slug, lead_price_ugx: params.lead_price_ugx },
    });

    revalidatePath("/admin/categories");
    revalidatePath("/categories");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateLocationCoverageAction(
  locationId: string,
  coverageStatus: CoverageStatus
): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    const { error } = await admin
      .from("locations")
      .update({ coverage_status: coverageStatus })
      .eq("id", locationId);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: "LOCATION_COVERAGE_UPDATED",
      entityType: "locations",
      entityId: locationId,
      details: { coverage_status: coverageStatus },
    });

    revalidatePath("/admin/locations");
    revalidatePath("/coverage");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}
