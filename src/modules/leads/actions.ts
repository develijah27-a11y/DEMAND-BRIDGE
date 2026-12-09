"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertRole } from "@/modules/auth/session";
import { toActionError, AppError, type ActionResult } from "@/lib/errors";
import { trackPlatformEvent } from "@/modules/analytics/events";
import { notify } from "@/modules/notifications/service";
import type { LeadStatus, LostReasonCode } from "@/types/database";

export async function respondToLeadAction(
  leadId: string,
  decision: "accept" | "decline",
  declineNote?: string
): Promise<ActionResult> {
  try {
    const auth = await assertRole(["merchant"]);
    const supabase = await createClient();
    const admin = createAdminClient();

    const { data: lead } = await supabase
      .from("leads")
      .select("id, business_id, request_id, status, lead_fee_ugx, is_billable")
      .eq("id", leadId)
      .single();

    if (!lead) throw new AppError("Lead not found or access denied.", "NOT_FOUND", 404);
    if (lead.status !== "new") {
      throw new AppError("This opportunity has already been responded to.", "INVALID_STATE", 400);
    }

    const nextStatus: LeadStatus = decision === "accept" ? "accepted" : "declined";
    const now = new Date().toISOString();

    const { error } = await supabase
      .from("leads")
      .update({
        status: nextStatus,
        accepted_at: decision === "accept" ? now : null,
        declined_at: decision === "decline" ? now : null,
      })
      .eq("id", leadId);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    await supabase.from("lead_events").insert({
      lead_id: leadId,
      actor_id: auth.userId,
      from_status: "new",
      to_status: nextStatus,
      note: declineNote || null,
    });

    if (decision === "accept" && lead.is_billable && lead.lead_fee_ugx > 0) {
      await admin
        .from("billing_records")
        .upsert(
          {
            business_id: lead.business_id,
            charge_type: "lead_charge",
            lead_id: lead.id,
            description: `Qualified lead fee`,
            amount_ugx: lead.lead_fee_ugx,
            status: "pending",
          },
          { onConflict: "lead_id,charge_type", ignoreDuplicates: true }
        );

      await trackPlatformEvent({
        eventName: "BILLING_CHARGED",
        actorId: auth.userId,
        requestId: lead.request_id,
        businessId: lead.business_id,
        metadata: { amount_ugx: lead.lead_fee_ugx, lead_id: lead.id },
      });
    }

    await trackPlatformEvent({
      eventName: decision === "accept" ? "LEAD_ACCEPTED" : "LEAD_DECLINED",
      actorId: auth.userId,
      requestId: lead.request_id,
      businessId: lead.business_id,
    });

    const { data: req } = await admin
      .from("purchase_requests")
      .select("customer_id, title")
      .eq("id", lead.request_id)
      .single();

    if (req && decision === "accept") {
      await notify({
        userId: req.customer_id,
        eventType: "LEAD_ACCEPTED",
        title: "A business is preparing your offer",
        body: `A matched business accepted your request "${req.title}" and may submit a quotation shortly.`,
        actionUrl: `/app/customer/requests/${lead.request_id}`,
      });
    }

    revalidatePath("/app/business");
    revalidatePath("/app/business/opportunities");
    revalidatePath("/app/business/leads");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateLeadStatusAction(params: {
  leadId: string;
  toStatus: Extract<LeadStatus, "contacted" | "won" | "lost">;
  lostReason?: LostReasonCode;
  lostNotes?: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["merchant"]);
    const supabase = await createClient();

    if (params.toStatus === "lost" && !params.lostReason) {
      throw new AppError("Please select a reason when marking a lead as lost.", "VALIDATION_ERROR", 400);
    }

    const { data: lead } = await supabase
      .from("leads")
      .select("id, status, request_id, business_id")
      .eq("id", params.leadId)
      .single();

    if (!lead) throw new AppError("Lead not found.", "NOT_FOUND", 404);

    const now = new Date().toISOString();
    const { error } = await supabase
      .from("leads")
      .update({
        status: params.toStatus,
        contacted_at: params.toStatus === "contacted" ? now : undefined,
        closed_at: params.toStatus === "won" || params.toStatus === "lost" ? now : undefined,
        lost_reason: params.toStatus === "lost" ? params.lostReason : null,
        lost_notes: params.toStatus === "lost" ? params.lostNotes ?? null : null,
      })
      .eq("id", params.leadId);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    await supabase.from("lead_events").insert({
      lead_id: params.leadId,
      actor_id: auth.userId,
      from_status: lead.status,
      to_status: params.toStatus,
      note: params.lostNotes ?? null,
      metadata: params.lostReason ? { lost_reason: params.lostReason } : {},
    });

    revalidatePath("/app/business/leads");
    revalidatePath(`/app/business/leads/${params.leadId}`);
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}
