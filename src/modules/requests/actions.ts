"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertRole } from "@/modules/auth/session";
import { createRequestSchema } from "@/modules/validation/schemas";
import { toActionError, AppError, type ActionResult } from "@/lib/errors";
import { trackPlatformEvent } from "@/modules/analytics/events";
import { notify } from "@/modules/notifications/service";
import { runMatchingForRequest } from "@/modules/matching/runner";
import { ensureOrderFromQuotation } from "@/modules/orders/actions";
import { checkRateLimit } from "@/lib/rate-limit";

export async function createPurchaseRequestAction(
  input: unknown
): Promise<ActionResult<{ requestId: string; matchedCount: number }>> {
  try {
    const auth = await assertRole(["customer", "admin", "owner"]);
    const rl = checkRateLimit(`create_req:${auth.userId}`, 10, 60_000);
    if (!rl.allowed) {
      throw new AppError("Too many requests submitted. Please wait a moment.", "RATE_LIMITED", 429);
    }

    const parsed = createRequestSchema.safeParse(input);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || "Invalid request input.", "VALIDATION_ERROR", 400);
    }

    const data = parsed.data;
    const supabase = await createClient();

    // Prevent accidental duplicate request submissions within 5 minutes
    const fiveMinAgo = new Date(Date.now() - 5 * 60_000).toISOString();
    const { data: recentDup } = await supabase
      .from("purchase_requests")
      .select("id")
      .eq("customer_id", auth.userId)
      .eq("category_id", data.category_id)
      .eq("location_id", data.location_id)
      .ilike("title", data.title.trim())
      .gte("created_at", fiveMinAgo)
      .maybeSingle<{ id: string }>();

    if (recentDup) {
      throw new AppError(
        "You already submitted this exact request a moment ago. Redirecting to your existing request.",
        "DUPLICATE_REQUEST",
        409
      );
    }

    const { data: created, error } = await supabase
      .from("purchase_requests")
      .insert({
        customer_id: auth.userId,
        request_type: data.request_type,
        category_id: data.category_id,
        subcategory_id: data.subcategory_id || null,
        location_id: data.location_id,
        title: data.title,
        description: data.description,
        budget_min_ugx: data.budget_min_ugx ?? null,
        budget_max_ugx: data.budget_max_ugx ?? null,
        quantity: data.quantity ?? null,
        quantity_unit: data.quantity_unit ?? null,
        deadline_date: data.deadline_date || null,
        urgency: data.urgency,
        status: "verified",
        contact_name: data.contact_name,
        contact_phone: data.contact_phone || null,
        contact_email: data.contact_email || auth.email,
        consent_to_share_contact: data.consent_to_share_contact,
        contact_verified_at: new Date().toISOString(),
      })
      .select("id")
      .single<{ id: string }>();

    if (error || !created) {
      throw new AppError(error?.message || "Failed to create request.", "DB_ERROR", 500);
    }

    if (Object.keys(data.attributes).length > 0) {
      await supabase.from("request_attributes").insert({
        request_id: created.id,
        attributes: data.attributes,
      });
    }

    if (data.attachments.length > 0) {
      await supabase.from("request_attachments").insert(
        data.attachments.map((att) => ({
          request_id: created.id,
          storage_path: att.storage_path,
          file_name: att.file_name,
          mime_type: att.mime_type,
          size_bytes: att.size_bytes,
        }))
      );
    }

    await trackPlatformEvent({
      eventName: "REQUEST_CREATED",
      actorId: auth.userId,
      requestId: created.id,
      categoryId: data.category_id,
      locationId: data.location_id,
    });

    await trackPlatformEvent({
      eventName: "REQUEST_VERIFIED",
      actorId: auth.userId,
      requestId: created.id,
      categoryId: data.category_id,
      locationId: data.location_id,
    });

    let matchedCount = 0;
    try {
      const matchRes = await runMatchingForRequest(created.id);
      matchedCount = matchRes.matchedCount;
    } catch {
      // Request remains verified even if matching runs asynchronously later
    }

    await notify({
      userId: auth.userId,
      eventType: "REQUEST_CREATED",
      title: "Request submitted",
      body:
        matchedCount > 0
          ? `Your request "${data.title}" was matched to ${matchedCount} eligible businesses.`
          : `Your request "${data.title}" has been received and verified.`,
      actionUrl: `/app/customer/requests/${created.id}`,
    });

    revalidatePath("/app/customer");
    revalidatePath("/app/customer/requests");

    return { ok: true, data: { requestId: created.id, matchedCount } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updatePurchaseRequestAction(params: {
  requestId: string;
  title: string;
  description: string;
  budget_min_ugx?: number | null;
  budget_max_ugx?: number | null;
  deadline_date?: string | null;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer", "admin", "owner"]);
    const supabase = await createClient();

    const { data: existing } = await supabase
      .from("purchase_requests")
      .select("id, status, customer_id")
      .eq("id", params.requestId)
      .eq("customer_id", auth.userId)
      .single();

    if (!existing) throw new AppError("Request not found.", "NOT_FOUND", 404);
    if (!["draft", "pending_verification", "verified", "no_available_suppliers"].includes(existing.status)) {
      throw new AppError("Requests with active offers or selection cannot be edited.", "INVALID_STATE", 400);
    }

    const { error } = await supabase
      .from("purchase_requests")
      .update({
        title: params.title.trim(),
        description: params.description.trim(),
        budget_min_ugx: params.budget_min_ugx ?? null,
        budget_max_ugx: params.budget_max_ugx ?? null,
        deadline_date: params.deadline_date || null,
      })
      .eq("id", params.requestId)
      .eq("customer_id", auth.userId);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    revalidatePath(`/app/customer/requests/${params.requestId}`);
    revalidatePath("/app/customer/requests");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function cancelPurchaseRequestAction(
  requestId: string
): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer", "admin", "owner"]);
    const supabase = await createClient();

    const { error } = await supabase
      .from("purchase_requests")
      .update({ status: "cancelled" })
      .eq("id", requestId)
      .eq("customer_id", auth.userId);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    revalidatePath("/app/customer/requests");
    revalidatePath(`/app/customer/requests/${requestId}`);
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function selectQuotationAction(
  quotationId: string
): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer"]);
    const admin = createAdminClient();

    const { data: quote } = await admin
      .from("quotations")
      .select("id, request_id, business_id, lead_id, total_ugx, delivery_fee_ugx, delivery_timeline, availability_summary, warranty_terms")
      .eq("id", quotationId)
      .single();

    if (!quote) throw new AppError("Quotation not found.", "NOT_FOUND", 404);

    const { data: req } = await admin
      .from("purchase_requests")
      .select("id, customer_id, title, status")
      .eq("id", quote.request_id)
      .single();

    if (!req || req.customer_id !== auth.userId) {
      throw new AppError("Unauthorized.", "FORBIDDEN", 403);
    }

    const { data: claimedReq } = await admin
      .from("purchase_requests")
      .update({ status: "selected" })
      .eq("id", quote.request_id)
      .not("status", "in", "(selected,fulfilled,cancelled)")
      .select("id")
      .maybeSingle();

    if (!claimedReq) {
      throw new AppError("A seller has already been selected for this request.", "CONFLICT", 409);
    }

    await admin
      .from("quotations")
      .update({ status: "selected", selected_at: new Date().toISOString() })
      .eq("id", quotationId);

    await admin
      .from("quotations")
      .update({ status: "rejected" })
      .eq("request_id", quote.request_id)
      .neq("id", quotationId)
      .in("status", ["submitted", "viewed", "shortlisted"]);

    await admin
      .from("leads")
      .update({ contact_unlocked: true })
      .eq("id", quote.lead_id);

    await admin.from("transaction_outcomes").upsert(
      {
        request_id: quote.request_id,
        selected_quotation_id: quotationId,
        business_id: quote.business_id,
        customer_id: auth.userId,
        status: "pending",
        agreed_amount_ugx: quote.total_ugx,
      },
      { onConflict: "request_id" }
    );

    // Ensure consent-gated conversation exists
    const { data: conv } = await admin
      .from("conversations")
      .upsert(
        {
          request_id: quote.request_id,
          lead_id: quote.lead_id,
          customer_id: auth.userId,
          business_id: quote.business_id,
          is_active: true,
        },
        { onConflict: "lead_id" }
      )
      .select("id")
      .single();

    await ensureOrderFromQuotation({
      admin,
      quotationId,
      requestId: quote.request_id,
      leadId: quote.lead_id,
      customerId: auth.userId,
      businessId: quote.business_id,
      conversationId: conv?.id ?? null,
      acceptedTotalUgx: Number(quote.total_ugx),
      acceptedDeliveryFeeUgx: Number(quote.delivery_fee_ugx ?? 0),
      acceptedTermsSnapshot: {
        delivery_timeline: quote.delivery_timeline,
        availability_summary: quote.availability_summary,
        warranty_terms: quote.warranty_terms,
      },
      status: "confirmed",
    });

    const { data: biz } = await admin
      .from("businesses")
      .select("owner_profile_id")
      .eq("id", quote.business_id)
      .single();

    if (biz?.owner_profile_id) {
      await notify({
        userId: biz.owner_profile_id,
        eventType: "OFFER_SELECTED",
        title: "Your quotation was selected!",
        body: `A customer selected your offer for "${req.title}".`,
        actionUrl: "/app/business/orders",
      });
    }

    await trackPlatformEvent({
      eventName: "OFFER_SELECTED",
      actorId: auth.userId,
      requestId: quote.request_id,
      businessId: quote.business_id,
      metadata: { quotation_id: quotationId },
    });

    revalidatePath(`/app/customer/requests/${quote.request_id}`);
    revalidatePath("/app/customer/offers");
    revalidatePath("/app/customer/orders");
    revalidatePath("/app/business/orders");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function confirmTransactionOutcomeAction(
  requestId: string,
  completed: boolean,
  notes?: string
): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer"]);
    const admin = createAdminClient();

    const { data: outcome } = await admin
      .from("transaction_outcomes")
      .select("*")
      .eq("request_id", requestId)
      .eq("customer_id", auth.userId)
      .single();

    if (!outcome) throw new AppError("No selected merchant outcome found.", "NOT_FOUND", 404);

    await admin
      .from("transaction_outcomes")
      .update({
        status: completed ? "confirmed_sale" : "not_completed",
        customer_confirmed_at: new Date().toISOString(),
        notes: notes ?? null,
      })
      .eq("id", outcome.id);

    await admin
      .from("purchase_requests")
      .update({ status: completed ? "fulfilled" : "selected" })
      .eq("id", requestId);

    await trackPlatformEvent({
      eventName: completed ? "PURCHASE_CONFIRMED" : "PURCHASE_FAILED",
      actorId: auth.userId,
      requestId,
      businessId: outcome.business_id,
    });

    revalidatePath(`/app/customer/requests/${requestId}`);
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function confirmOfferPurchaseAction(
  quotationId: string
): Promise<ActionResult<{ conversationId?: string }>> {
  try {
    const auth = await assertRole(["customer"]);
    const admin = createAdminClient();

    const { data: quote } = await admin
      .from("quotations")
      .select("id, request_id, business_id, lead_id, total_ugx, delivery_fee_ugx, delivery_timeline, availability_summary, warranty_terms")
      .eq("id", quotationId)
      .single();

    if (!quote) throw new AppError("Offer not found.", "NOT_FOUND", 404);

    const { data: req } = await admin
      .from("purchase_requests")
      .select("id, customer_id, title")
      .eq("id", quote.request_id)
      .single();

    if (!req || req.customer_id !== auth.userId) {
      throw new AppError("Unauthorized.", "FORBIDDEN", 403);
    }

    const { data: claimedReq } = await admin
      .from("purchase_requests")
      .update({ status: "fulfilled" })
      .eq("id", quote.request_id)
      .not("status", "in", "(selected,fulfilled,cancelled)")
      .select("id")
      .maybeSingle();

    if (!claimedReq) {
      throw new AppError("This request already has a confirmed order.", "CONFLICT", 409);
    }

    const now = new Date().toISOString();

    await admin
      .from("quotations")
      .update({ status: "selected", selected_at: now })
      .eq("id", quotationId);

    await admin
      .from("quotations")
      .update({ status: "rejected" })
      .eq("request_id", quote.request_id)
      .neq("id", quotationId)
      .in("status", ["submitted", "viewed", "shortlisted"]);

    await admin
      .from("leads")
      .update({ status: "won", won_at: now, contact_unlocked: true })
      .eq("id", quote.lead_id);

    await admin.from("lead_events").insert({
      lead_id: quote.lead_id,
      actor_id: auth.userId,
      to_status: "won",
      note: `Customer confirmed purchase (${quote.total_ugx} UGX)`,
    });

    await admin.from("transaction_outcomes").upsert(
      {
        request_id: quote.request_id,
        selected_quotation_id: quotationId,
        business_id: quote.business_id,
        customer_id: auth.userId,
        status: "confirmed_sale",
        agreed_amount_ugx: quote.total_ugx,
        customer_confirmed_at: now,
      },
      { onConflict: "request_id" }
    );

    const { data: conv } = await admin
      .from("conversations")
      .upsert(
        {
          request_id: quote.request_id,
          lead_id: quote.lead_id,
          customer_id: auth.userId,
          business_id: quote.business_id,
          is_active: true,
        },
        { onConflict: "lead_id" }
      )
      .select("id")
      .single();

    await ensureOrderFromQuotation({
      admin,
      quotationId,
      requestId: quote.request_id,
      leadId: quote.lead_id,
      customerId: auth.userId,
      businessId: quote.business_id,
      conversationId: conv?.id ?? null,
      acceptedTotalUgx: Number(quote.total_ugx),
      acceptedDeliveryFeeUgx: Number(quote.delivery_fee_ugx ?? 0),
      acceptedTermsSnapshot: {
        delivery_timeline: quote.delivery_timeline,
        availability_summary: quote.availability_summary,
        warranty_terms: quote.warranty_terms,
      },
      status: "confirmed",
    });

    const { data: biz } = await admin
      .from("businesses")
      .select("owner_profile_id")
      .eq("id", quote.business_id)
      .single();

    if (biz?.owner_profile_id) {
      await notify({
        userId: biz.owner_profile_id,
        eventType: "OFFER_SELECTED",
        title: "Order confirmed!",
        body: `A customer confirmed their order for "${req.title}" (${quote.total_ugx.toLocaleString()} UGX).`,
        actionUrl: "/app/business/orders",
      });
    }

    await trackPlatformEvent({
      eventName: "OFFER_SELECTED",
      actorId: auth.userId,
      requestId: quote.request_id,
      businessId: quote.business_id,
      metadata: { quotation_id: quotationId },
    });

    await trackPlatformEvent({
      eventName: "PURCHASE_CONFIRMED",
      actorId: auth.userId,
      requestId: quote.request_id,
      businessId: quote.business_id,
      metadata: { quotation_id: quotationId, amount_ugx: quote.total_ugx },
    });

    revalidatePath("/app/customer/offers");
    revalidatePath(`/app/customer/offers/${quotationId}`);
    revalidatePath("/app/customer/orders");
    revalidatePath(`/app/customer/requests/${quote.request_id}`);
    revalidatePath("/app/business");
    revalidatePath("/app/business/orders");
    revalidatePath("/app/business/leads");
    revalidatePath("/app/business/quotations");
    revalidatePath("/admin");
    revalidatePath("/owner");

    return { ok: true, data: { conversationId: conv?.id } };
  } catch (err) {
    return toActionError(err);
  }
}
