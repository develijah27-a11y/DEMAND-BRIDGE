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
    if (lead.status !== "new" && lead.status !== "reviewing") {
      throw new AppError("This opportunity has already been responded to.", "INVALID_STATE", 400);
    }

    // Check active subscription & monthly lead allowance when accepting
    let activeSub: {
      id: string;
      leads_used_in_period: number;
      plan_code: string;
      allowance: number;
    } | null = null;

    if (decision === "accept") {
      const { data: sub } = await admin
        .from("subscriptions")
        .select("id, leads_used_in_period, subscription_plans(code, monthly_lead_allowance)")
        .eq("business_id", lead.business_id)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (sub) {
        const planRaw = Array.isArray(sub.subscription_plans)
          ? sub.subscription_plans[0]
          : sub.subscription_plans;
        const plan = planRaw as { code?: string; monthly_lead_allowance?: number } | null;
        activeSub = {
          id: sub.id,
          leads_used_in_period: sub.leads_used_in_period ?? 0,
          plan_code: plan?.code ?? "free",
          allowance: plan?.monthly_lead_allowance ?? 5,
        };

        if (activeSub.plan_code === "free" && activeSub.leads_used_in_period >= activeSub.allowance) {
          throw new AppError(
            `Starter plan monthly limit of ${activeSub.allowance} leads reached. Upgrade to Growth (UGX 30,000/month) to accept more leads.`,
            "PLAN_LIMIT_REACHED",
            402
          );
        }
      }
    }

    const nextStatus: LeadStatus = decision === "accept" ? "accepted" : "declined";
    const now = new Date().toISOString();

    const coveredByGrowthPlan =
      decision === "accept" &&
      activeSub !== null &&
      activeSub.plan_code === "growth" &&
      activeSub.leads_used_in_period < activeSub.allowance;

    const effectiveFeeUgx = coveredByGrowthPlan ? 0 : lead.lead_fee_ugx;

    const { error } = await supabase
      .from("leads")
      .update({
        status: nextStatus,
        lead_fee_ugx: effectiveFeeUgx,
        is_billable: decision === "accept" && !coveredByGrowthPlan && effectiveFeeUgx > 0,
        accepted_at: decision === "accept" ? now : null,
        declined_at: decision === "decline" ? now : null,
      })
      .eq("id", leadId);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    await supabase.from("lead_events").insert({
      lead_id: leadId,
      actor_id: auth.userId,
      from_status: lead.status,
      to_status: nextStatus,
      note: coveredByGrowthPlan
        ? "Accepted (included in Growth monthly allowance)"
        : declineNote || null,
    });

    if (decision === "accept" && activeSub) {
      await admin
        .from("subscriptions")
        .update({ leads_used_in_period: activeSub.leads_used_in_period + 1 })
        .eq("id", activeSub.id);
    }

    if (decision === "accept" && !coveredByGrowthPlan && lead.is_billable && effectiveFeeUgx > 0) {
      await admin
        .from("billing_records")
        .upsert(
          {
            business_id: lead.business_id,
            charge_type: "lead_charge",
            lead_id: lead.id,
            description: "Qualified lead fee",
            amount_ugx: effectiveFeeUgx,
            status: "pending",
          },
          { onConflict: "lead_id,charge_type", ignoreDuplicates: true }
        );

      await trackPlatformEvent({
        eventName: "BILLING_CHARGED",
        actorId: auth.userId,
        requestId: lead.request_id,
        businessId: lead.business_id,
        metadata: { amount_ugx: effectiveFeeUgx, lead_id: lead.id },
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
    revalidatePath("/app/business/billing");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateLeadStatusAction(params: {
  leadId: string;
  toStatus: Extract<
    LeadStatus,
    | "reviewing"
    | "preparing_quote"
    | "contacted"
    | "customer_reviewing"
    | "follow_up_required"
    | "won"
    | "lost"
  >;
  lostReason?: LostReasonCode;
  lostNotes?: string;
  note?: string;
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
      note: params.note || params.lostNotes || null,
      metadata: params.lostReason ? { lost_reason: params.lostReason } : {},
    });

    revalidatePath("/app/business/leads");
    revalidatePath(`/app/business/leads/${params.leadId}`);
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}
