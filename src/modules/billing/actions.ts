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
