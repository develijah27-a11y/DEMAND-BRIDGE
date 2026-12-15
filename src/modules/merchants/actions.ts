"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertRole } from "@/modules/auth/session";
import { businessProfileSchema } from "@/modules/validation/schemas";
import { toActionError, AppError, type ActionResult } from "@/lib/errors";
import { slugify } from "@/lib/utils";
import { writeAuditLog } from "@/modules/audit/logger";
import { recomputeCoverageForBusiness } from "@/modules/locations/coverage";
import { notifyAdminsAndOwners } from "@/modules/notifications/service";

export async function upsertBusinessProfileAction(
  input: unknown
): Promise<ActionResult<{ businessId: string }>> {
  try {
    const auth = await assertRole(["merchant", "admin", "owner"]);
    const parsed = businessProfileSchema.safeParse(input);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || "Invalid business profile.", "VALIDATION_ERROR", 400);
    }

    const data = parsed.data;
    const admin = createAdminClient();

    const { data: existing } = await admin
      .from("businesses")
      .select("id")
      .eq("owner_profile_id", auth.userId)
      .is("deleted_at", null)
      .maybeSingle<{ id: string }>();

    if (existing) {
      const { error } = await admin
        .from("businesses")
        .update({
          name: data.name,
          description: data.description,
          primary_phone: data.primary_phone,
          whatsapp_phone: data.whatsapp_phone || null,
          business_email: data.business_email,
          headquarters_location_id: data.headquarters_location_id,
          physical_address: data.physical_address,
          registration_number: data.registration_number || null,
          tin_number: data.tin_number || null,
          covers_all_uganda: data.covers_all_uganda,
          ...(data.verification_documents
            ? { verification_documents: data.verification_documents }
            : {}),
          last_active_at: new Date().toISOString(),
        })
        .eq("id", existing.id);

      if (error) throw new AppError(error.message, "DB_ERROR", 500);

      // Ensure owner membership row exists so member-scoped policies always work
      await admin
        .from("business_members")
        .upsert(
          { business_id: existing.id, profile_id: auth.userId, member_role: "owner" },
          { onConflict: "business_id,profile_id", ignoreDuplicates: true }
        );

      await recomputeCoverageForBusiness(existing.id);
      revalidatePath("/app/business");
      revalidatePath("/app/business/profile");
      revalidatePath("/coverage");
      return { ok: true, data: { businessId: existing.id } };
    }

    const baseSlug = slugify(data.name) || "business";
    const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

    const { data: created, error } = await admin
      .from("businesses")
      .insert({
        owner_profile_id: auth.userId,
        name: data.name,
        slug: uniqueSlug,
        description: data.description,
        primary_phone: data.primary_phone,
        whatsapp_phone: data.whatsapp_phone || null,
        business_email: data.business_email,
        headquarters_location_id: data.headquarters_location_id,
        physical_address: data.physical_address,
        registration_number: data.registration_number || null,
        tin_number: data.tin_number || null,
        covers_all_uganda: data.covers_all_uganda,
        verification_documents: data.verification_documents ?? [],
        verification_status: "pending_review",
        status: "pending",
      })
      .select("id")
      .single<{ id: string }>();

    if (error || !created) {
      throw new AppError(error?.message || "Failed to register business.", "DB_ERROR", 500);
    }

    await admin.from("business_members").insert({
      business_id: created.id,
      profile_id: auth.userId,
      member_role: "owner",
    });

    // Assign default Free plan subscription
    const { data: freePlan } = await admin
      .from("subscription_plans")
      .select("id")
      .eq("code", "free")
      .single<{ id: string }>();

    if (freePlan) {
      await admin.from("subscriptions").insert({
        business_id: created.id,
        plan_id: freePlan.id,
        status: "active",
      });
    }

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: "BUSINESS_REGISTERED",
      entityType: "businesses",
      entityId: created.id,
      details: { name: data.name },
    });

    await notifyAdminsAndOwners({
      eventType: "BUSINESS_VERIFICATION",
      title: "New business awaiting verification",
      body: `${data.name} registered and is waiting for verification review.`,
      actionUrl: "/admin/verification",
    });

    revalidatePath("/app/business");
    revalidatePath("/app/business/profile");
    revalidatePath("/app/business/verification");
    revalidatePath("/admin/verification");
    return { ok: true, data: { businessId: created.id } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateBusinessCategoriesAndAreasAction(params: {
  businessId: string;
  categoryIds: string[];
  locationIds: string[];
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["merchant", "admin", "owner"]);
    const admin = createAdminClient();

    if (auth.profile.role === "merchant") {
      const { data: biz } = await admin
        .from("businesses")
        .select("id")
        .eq("id", params.businessId)
        .eq("owner_profile_id", auth.userId)
        .is("deleted_at", null)
        .maybeSingle();
      if (!biz) {
        throw new AppError("You do not have permission to update this business.", "FORBIDDEN", 403);
      }
    }

    const { error: delCatsErr } = await admin
      .from("business_categories")
      .delete()
      .eq("business_id", params.businessId);
    if (delCatsErr) throw new AppError(delCatsErr.message, "DB_ERROR", 500);

    if (params.categoryIds.length > 0) {
      const { error: insCatsErr } = await admin.from("business_categories").insert(
        params.categoryIds.map((catId, idx) => ({
          business_id: params.businessId,
          category_id: catId,
          is_primary: idx === 0,
        }))
      );
      if (insCatsErr) throw new AppError(insCatsErr.message, "DB_ERROR", 500);
    }

    const { error: delAreasErr } = await admin
      .from("business_service_areas")
      .delete()
      .eq("business_id", params.businessId);
    if (delAreasErr) throw new AppError(delAreasErr.message, "DB_ERROR", 500);

    if (params.locationIds.length > 0) {
      const { error: insAreasErr } = await admin.from("business_service_areas").insert(
        params.locationIds.map((locId) => ({
          business_id: params.businessId,
          location_id: locId,
          delivery_available: true,
          onsite_service_available: true,
        }))
      );
      if (insAreasErr) throw new AppError(insAreasErr.message, "DB_ERROR", 500);
    }

    revalidatePath("/app/business/catalogue");
    revalidatePath("/app/business/locations");
    revalidatePath("/coverage");
    await recomputeCoverageForBusiness(params.businessId);
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function addBusinessCapabilityAction(params: {
  businessId: string;
  capabilityType: "product" | "service" | "procurement";
  title: string;
  description?: string;
  keywordsCsv: string;
  minOrderUgx?: number | null;
  maxOrderUgx?: number | null;
  indicativePriceUgx?: number | null;
  photoStoragePath?: string | null;
  isAvailable?: boolean;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["merchant", "admin", "owner"]);
    const admin = createAdminClient();

    if (auth.profile.role === "merchant") {
      const { data: biz } = await admin
        .from("businesses")
        .select("id")
        .eq("id", params.businessId)
        .eq("owner_profile_id", auth.userId)
        .maybeSingle();
      if (!biz) throw new AppError("Permission denied.", "FORBIDDEN", 403);
    }

    const keywords = params.keywordsCsv
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);

    const baseRow = {
      business_id: params.businessId,
      capability_type: params.capabilityType,
      title: params.title.trim(),
      description: params.description?.trim() || null,
      keywords,
      min_order_ugx: params.minOrderUgx ?? null,
      max_order_ugx: params.maxOrderUgx ?? null,
      is_available: params.isAvailable ?? true,
    };

    const { error } = await admin.from("business_capabilities").insert({
      ...baseRow,
      indicative_price_ugx: params.indicativePriceUgx ?? null,
      photo_storage_path: params.photoStoragePath ?? null,
    });

    // Fallback if migration 0015 columns have not yet been applied
    if (error && (error.message.includes("indicative_price_ugx") || error.message.includes("photo_storage_path"))) {
      const { error: fallbackErr } = await admin.from("business_capabilities").insert(baseRow);
      if (fallbackErr) throw new AppError(fallbackErr.message, "DB_ERROR", 500);
    } else if (error) {
      throw new AppError(error.message, "DB_ERROR", 500);
    }

    revalidatePath("/app/business/catalogue");
    revalidatePath("/businesses");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function toggleBusinessCapabilityAvailabilityAction(params: {
  capabilityId: string;
  isAvailable: boolean;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["merchant", "admin", "owner"]);
    const admin = createAdminClient();

    if (auth.profile.role === "merchant") {
      const { data: cap } = await admin
        .from("business_capabilities")
        .select("id, businesses!inner(owner_profile_id)")
        .eq("id", params.capabilityId)
        .eq("businesses.owner_profile_id", auth.userId)
        .maybeSingle();
      if (!cap) throw new AppError("Permission denied.", "FORBIDDEN", 403);
    }

    const { error } = await admin
      .from("business_capabilities")
      .update({ is_available: params.isAvailable })
      .eq("id", params.capabilityId);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    revalidatePath("/app/business/catalogue");
    revalidatePath("/businesses");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function deleteBusinessCapabilityAction(capabilityId: string): Promise<ActionResult> {
  try {
    const auth = await assertRole(["merchant", "admin", "owner"]);
    const admin = createAdminClient();

    if (auth.profile.role === "merchant") {
      const { data: cap } = await admin
        .from("business_capabilities")
        .select("id, businesses!inner(owner_profile_id)")
        .eq("id", capabilityId)
        .eq("businesses.owner_profile_id", auth.userId)
        .maybeSingle();
      if (!cap) throw new AppError("Permission denied.", "FORBIDDEN", 403);
    }

    const { error } = await admin
      .from("business_capabilities")
      .delete()
      .eq("id", capabilityId);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    revalidatePath("/app/business/catalogue");
    revalidatePath("/businesses");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function submitVerificationDocumentsAction(
  documents: Array<{ storage_path: string; file_name: string; mime_type: string }>
): Promise<ActionResult> {
  try {
    const auth = await assertRole(["merchant", "admin", "owner"]);
    if (!documents || documents.length === 0) {
      throw new AppError("Please upload at least one verification document.", "VALIDATION_ERROR", 400);
    }

    const admin = createAdminClient();
    const { data: biz, error: findErr } = await admin
      .from("businesses")
      .select("id, name")
      .eq("owner_profile_id", auth.userId)
      .is("deleted_at", null)
      .maybeSingle<{ id: string; name: string }>();

    if (findErr || !biz) {
      throw new AppError("Register your business profile first.", "NOT_FOUND", 404);
    }

    const { error: updErr } = await admin
      .from("businesses")
      .update({
        verification_documents: documents,
        verification_status: "pending_review",
        last_active_at: new Date().toISOString(),
      })
      .eq("id", biz.id);

    if (updErr) throw new AppError(updErr.message, "DB_ERROR", 500);

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: "VERIFICATION_DOCUMENTS_SUBMITTED",
      entityType: "businesses",
      entityId: biz.id,
      details: { document_count: documents.length },
    });

    await notifyAdminsAndOwners({
      eventType: "BUSINESS_VERIFICATION",
      title: "Business verification submitted",
      body: `${biz.name} submitted ${documents.length} verification document(s) for review.`,
      actionUrl: "/admin/verification",
    });

    revalidatePath("/app/business");
    revalidatePath("/app/business/verification");
    revalidatePath("/admin/verification");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}
