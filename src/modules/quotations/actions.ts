"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertRole } from "@/modules/auth/session";
import { quotationSchema } from "@/modules/validation/schemas";
import { toActionError, AppError, type ActionResult } from "@/lib/errors";
import { trackPlatformEvent } from "@/modules/analytics/events";
import { notify } from "@/modules/notifications/service";
import { formatUGX } from "@/lib/utils";

export async function submitQuotationAction(
  input: unknown
): Promise<ActionResult<{ quotationId: string }>> {
  try {
    const auth = await assertRole(["merchant"]);
    const parsed = quotationSchema.safeParse(input);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || "Invalid quotation.", "VALIDATION_ERROR", 400);
    }

    const data = parsed.data;
    const supabase = await createClient();
    const admin = createAdminClient();

    const { data: lead } = await supabase
      .from("leads")
      .select("id, business_id, request_id, status")
      .eq("id", data.lead_id)
      .single();

    if (!lead) throw new AppError("Lead not found.", "NOT_FOUND", 404);
    if (lead.status === "declined" || lead.status === "lost") {
      throw new AppError("Cannot quote on a declined or closed lead.", "INVALID_STATE", 400);
    }

    const { data: existingQuote } = await admin
      .from("quotations")
      .select("id")
      .eq("lead_id", lead.id)
      .in("status", ["submitted", "viewed", "shortlisted", "selected"])
      .maybeSingle();

    if (existingQuote) {
      throw new AppError(
        "A quotation has already been submitted for this order.",
        "DUPLICATE_QUOTATION",
        409
      );
    }

    const subtotal = data.items.reduce(
      (sum, item) => sum + Math.round(item.quantity * item.unit_price_ugx),
      0
    );
    const total = subtotal + data.delivery_fee_ugx + data.labour_fee_ugx;

    const { data: quote, error } = await supabase
      .from("quotations")
      .insert({
        lead_id: lead.id,
        request_id: lead.request_id,
        business_id: lead.business_id,
        title: data.title,
        description: data.description,
        subtotal_ugx: subtotal,
        delivery_fee_ugx: data.delivery_fee_ugx,
        labour_fee_ugx: data.labour_fee_ugx,
        total_ugx: total,
        availability_summary: data.availability_summary,
        delivery_timeline: data.delivery_timeline,
        warranty_terms: data.warranty_terms || null,
        conditions: data.conditions || null,
        additional_notes: data.additional_notes || null,
        valid_until: data.valid_until,
        status: "submitted",
      })
      .select("id")
      .single<{ id: string }>();

    if (error || !quote) {
      throw new AppError(error?.message || "Failed to save quotation.", "DB_ERROR", 500);
    }

    await supabase.from("quotation_items").insert(
      data.items.map((item, index) => ({
        quotation_id: quote.id,
        item_name: item.item_name,
        description: item.description || null,
        quantity: item.quantity,
        unit: item.unit,
        unit_price_ugx: item.unit_price_ugx,
        total_price_ugx: Math.round(item.quantity * item.unit_price_ugx),
        sort_order: index + 1,
      }))
    );

    await admin
      .from("leads")
      .update({ status: "quoted", quoted_at: new Date().toISOString() })
      .eq("id", lead.id);

    await admin.from("lead_events").insert({
      lead_id: lead.id,
      actor_id: auth.userId,
      from_status: lead.status,
      to_status: "quoted",
      note: `Quotation submitted (${total} UGX)`,
    });

    await admin
      .from("purchase_requests")
      .update({ status: "offers_received" })
      .eq("id", lead.request_id)
      .in("status", ["verified", "matched"]);

    const { data: req } = await admin
      .from("purchase_requests")
      .select("customer_id, title")
      .eq("id", lead.request_id)
      .single();

    if (req) {
      await notify({
        userId: req.customer_id,
        eventType: "QUOTATION_SUBMITTED",
        title: "New price quote received",
        body: `You received an offer for "${req.title}" — Total: ${formatUGX(total)}.`,
        actionUrl: `/app/customer/offers/${quote.id}`,
      });
    }

    await trackPlatformEvent({
      eventName: "OFFER_SUBMITTED",
      actorId: auth.userId,
      requestId: lead.request_id,
      businessId: lead.business_id,
      metadata: { quotation_id: quote.id, total_ugx: total },
    });

    revalidatePath("/app/business/quotations");
    revalidatePath("/app/business/leads");
    revalidatePath("/app/customer/offers");
    revalidatePath("/app/customer");
    return { ok: true, data: { quotationId: quote.id } };
  } catch (err) {
    return toActionError(err);
  }
}
