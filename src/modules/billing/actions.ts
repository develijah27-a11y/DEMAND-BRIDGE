"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertRole } from "@/modules/auth/session";
import { toActionError, AppError, type ActionResult } from "@/lib/errors";
import { writeAuditLog } from "@/modules/audit/logger";
import { trackPlatformEvent } from "@/modules/analytics/events";

export async function submitPaymentReferenceAction(params: {
  billingRecordId: string;
  businessId: string;
  amountUgx: number;
  provider: "mtn_momo" | "airtel_money" | "bank_transfer" | "manual";
  providerReference: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["merchant"]);
    const supabase = await createClient();

    if (!params.providerReference.trim()) {
      throw new AppError("Enter a valid payment transaction reference.", "VALIDATION_ERROR", 400);
    }

    const { error } = await supabase.from("payment_records").insert({
      billing_record_id: params.billingRecordId,
      business_id: params.businessId,
      amount_ugx: params.amountUgx,
      provider: params.provider,
      provider_reference: params.providerReference.trim(),
      status: "pending",
      submitted_by: auth.userId,
    });

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    revalidatePath("/app/business/billing");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function verifyPaymentRecordAction(
  paymentRecordId: string,
  decision: "verified" | "failed",
  notes?: string
): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    const { data: payment, error } = await admin
      .from("payment_records")
      .update({
        status: decision,
        verified_by: auth.userId,
        verified_at: new Date().toISOString(),
        notes: notes ?? null,
      })
      .eq("id", paymentRecordId)
      .select("billing_record_id, business_id, amount_ugx")
      .single();

    if (error || !payment) {
      throw new AppError(error?.message || "Payment record not found.", "DB_ERROR", 500);
    }

    if (decision === "verified") {
      await admin
        .from("billing_records")
        .update({ status: "paid", settled_at: new Date().toISOString() })
        .eq("id", payment.billing_record_id);

      await trackPlatformEvent({
        eventName: "PAYMENT_CONFIRMED",
        actorId: auth.userId,
        businessId: payment.business_id,
        metadata: { amount_ugx: payment.amount_ugx, payment_record_id: paymentRecordId },
      });
    }

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: `PAYMENT_${decision.toUpperCase()}`,
      entityType: "payment_records",
      entityId: paymentRecordId,
      isSensitive: true,
      details: { amount_ugx: payment.amount_ugx, notes },
    });

    revalidatePath("/admin/revenue");
    revalidatePath("/owner/billing");
    revalidatePath("/owner/revenue");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function disputeBillingRecordAction(params: {
  billingRecordId: string;
  reason: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["merchant"]);
    const supabase = await createClient();

    if (!params.reason.trim() || params.reason.trim().length < 5) {
      throw new AppError("Provide a clear reason for the dispute.", "VALIDATION_ERROR", 400);
    }

    const { data: rec } = await supabase
      .from("billing_records")
      .select("id, business_id, dispute_status")
      .eq("id", params.billingRecordId)
      .single();

    if (!rec) throw new AppError("Billing record not found.", "NOT_FOUND", 404);
    if (rec.dispute_status === "open") {
      throw new AppError("A dispute is already open for this charge.", "INVALID_STATE", 400);
    }

    const admin = createAdminClient();
    await admin
      .from("billing_records")
      .update({
        dispute_status: "open",
        dispute_reason: params.reason.trim(),
        status: "disputed",
      })
      .eq("id", rec.id);

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: "BILLING_DISPUTE_OPENED",
      entityType: "billing_records",
      entityId: rec.id,
      details: { reason: params.reason.trim() },
    });

    revalidatePath("/app/business/billing");
    revalidatePath("/admin/revenue");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function resolveBillingDisputeAction(params: {
  billingRecordId: string;
  decision: "approve_refund" | "reject";
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    const { data: rec } = await admin
      .from("billing_records")
      .select("*")
      .eq("id", params.billingRecordId)
      .single();

    if (!rec) throw new AppError("Billing record not found.", "NOT_FOUND", 404);

    if (params.decision === "approve_refund") {
      await admin
        .from("billing_records")
        .update({ status: "refunded", dispute_status: "resolved" })
        .eq("id", rec.id);

      await admin.from("refunds").insert({
        billing_record_id: rec.id,
        business_id: rec.business_id,
        amount_ugx: rec.amount_ugx,
        reason: rec.dispute_reason || "Approved lead dispute refund",
        status: "processed",
        approved_by: auth.userId,
        processed_at: new Date().toISOString(),
      });
    } else {
      await admin
        .from("billing_records")
        .update({ status: "pending", dispute_status: "rejected" })
        .eq("id", rec.id);
    }

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: `BILLING_DISPUTE_${params.decision.toUpperCase()}`,
      entityType: "billing_records",
      entityId: rec.id,
      isSensitive: true,
      details: { amount_ugx: rec.amount_ugx },
    });

    revalidatePath("/admin/revenue");
    revalidatePath("/owner/revenue");
    revalidatePath("/app/business/billing");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}
