"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertRole } from "@/modules/auth/session";
import { toActionError, AppError, type ActionResult } from "@/lib/errors";
import { writeAuditLog } from "@/modules/audit/logger";
import { notify } from "@/modules/notifications/service";
import { recomputeCoverageForBusiness } from "@/modules/locations/coverage";
import type { BusinessStatus, CoverageStatus, VerificationStatus } from "@/types/database";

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

export async function updateBusinessStatusAction(params: {
  businessId: string;
  status: Extract<BusinessStatus, "active" | "paused" | "suspended">;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    const { error } = await admin
      .from("businesses")
      .update({ status: params.status })
      .eq("id", params.businessId);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    await recomputeCoverageForBusiness(params.businessId);

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: "BUSINESS_STATUS_UPDATED",
      entityType: "businesses",
      entityId: params.businessId,
      details: { status: params.status },
    });

    revalidatePath("/admin/businesses");
    revalidatePath(`/admin/businesses/${params.businessId}`);
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function toggleUserActiveAction(params: {
  profileId: string;
  isActive: boolean;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    const { error } = await admin
      .from("profiles")
      .update({ is_active: params.isActive })
      .eq("id", params.profileId)
      .eq("role", "customer");

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: params.isActive ? "CUSTOMER_ACTIVATED" : "CUSTOMER_DEACTIVATED",
      entityType: "profiles",
      entityId: params.profileId,
    });

    revalidatePath("/admin/customers");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function manualMatchOverrideAction(params: {
  requestId: string;
  businessId: string;
  reason: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    if (!params.reason.trim()) {
      throw new AppError("Provide a reason for manual match override.", "VALIDATION_ERROR", 400);
    }

    const { data: req } = await admin
      .from("purchase_requests")
      .select("id, title, category_id, categories:category_id(lead_price_ugx)")
      .eq("id", params.requestId)
      .single();

    if (!req) throw new AppError("Request not found.", "NOT_FOUND", 404);

    const catRaw = Array.isArray(req.categories) ? req.categories[0] : req.categories;
    const leadFee = (catRaw as { lead_price_ugx?: number } | null)?.lead_price_ugx ?? 3000;

    const { data: matchRow, error: matchErr } = await admin
      .from("matches")
      .upsert(
        {
          request_id: params.requestId,
          business_id: params.businessId,
          score: 100,
          match_reasons: ["Manual admin override"],
          is_manual_override: true,
          override_by: auth.userId,
          override_reason: params.reason.trim(),
        },
        { onConflict: "request_id,business_id" }
      )
      .select("id")
      .single();

    if (matchErr || !matchRow) throw new AppError(matchErr?.message || "Match failed.", "DB_ERROR", 500);

    const { data: leadRow, error: leadErr } = await admin
      .from("leads")
      .upsert(
        {
          match_id: matchRow.id,
          request_id: params.requestId,
          business_id: params.businessId,
          status: "new",
          lead_fee_ugx: leadFee,
          is_billable: true,
        },
        { onConflict: "request_id,business_id" }
      )
      .select("id")
      .single();

    if (leadErr || !leadRow) throw new AppError(leadErr?.message || "Lead creation failed.", "DB_ERROR", 500);

    await admin
      .from("purchase_requests")
      .update({ status: "matched" })
      .eq("id", params.requestId)
      .in("status", ["verified", "no_available_suppliers", "partially_fulfilled"]);

    const { data: biz } = await admin
      .from("businesses")
      .select("owner_profile_id")
      .eq("id", params.businessId)
      .single();

    if (biz?.owner_profile_id) {
      await notify({
        userId: biz.owner_profile_id,
        eventType: "OPPORTUNITY_DELIVERED",
        title: "New matched customer opportunity",
        body: `An opportunity for "${req.title}" has been assigned to your business.`,
        actionUrl: `/app/business/opportunities/${leadRow.id}`,
      });
    }

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: "MANUAL_MATCH_OVERRIDE",
      entityType: "purchase_requests",
      entityId: params.requestId,
      details: { business_id: params.businessId, reason: params.reason.trim() },
    });

    revalidatePath(`/admin/requests/${params.requestId}`);
    revalidatePath("/admin/matching");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function resolveComplaintAction(params: {
  complaintId: string;
  status: "under_review" | "resolved" | "dismissed";
  resolutionNotes?: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    const { error } = await admin
      .from("complaints")
      .update({
        status: params.status,
        assigned_admin_id: auth.userId,
        resolution_notes: params.resolutionNotes?.trim() || null,
        resolved_at:
          params.status === "resolved" || params.status === "dismissed"
            ? new Date().toISOString()
            : null,
      })
      .eq("id", params.complaintId);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: `COMPLAINT_${params.status.toUpperCase()}`,
      entityType: "complaints",
      entityId: params.complaintId,
      details: { resolution_notes: params.resolutionNotes },
    });

    revalidatePath("/admin/complaints");
    revalidatePath("/admin");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function toggleCategoryActiveAction(params: {
  categoryId: string;
  isActive: boolean;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    const { error } = await admin
      .from("categories")
      .update({ is_active: params.isActive })
      .eq("id", params.categoryId);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: params.isActive ? "CATEGORY_ACTIVATED" : "CATEGORY_DEACTIVATED",
      entityType: "categories",
      entityId: params.categoryId,
    });

    revalidatePath("/admin/categories");
    revalidatePath("/categories");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}
