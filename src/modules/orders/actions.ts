"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertRole } from "@/modules/auth/session";
import { toActionError, AppError, type ActionResult } from "@/lib/errors";
import { notify } from "@/modules/notifications/service";

export async function ensureOrderFromQuotation(params: {
  admin: ReturnType<typeof createAdminClient>;
  quotationId: string;
  requestId: string;
  leadId: string;
  customerId: string;
  businessId: string;
  conversationId?: string | null;
  acceptedTotalUgx: number;
  acceptedDeliveryFeeUgx?: number;
  acceptedTermsSnapshot?: Record<string, unknown>;
  status?: string;
}): Promise<string | null> {
  try {
    const { data, error } = await params.admin
      .from("orders")
      .upsert(
        {
          request_id: params.requestId,
          quotation_id: params.quotationId,
          lead_id: params.leadId,
          customer_id: params.customerId,
          business_id: params.businessId,
          conversation_id: params.conversationId ?? null,
          accepted_total_ugx: params.acceptedTotalUgx,
          accepted_delivery_fee_ugx: params.acceptedDeliveryFeeUgx ?? 0,
          accepted_terms_snapshot: params.acceptedTermsSnapshot ?? {},
          status: params.status ?? "confirmed",
        },
        { onConflict: "request_id" }
      )
      .select("id")
      .maybeSingle<{ id: string }>();

    if (error) {
      // Gracefully skip if migration 0015 has not yet been applied
      return null;
    }
    return data?.id ?? null;
  } catch {
    return null;
  }
}

async function assertOrderAccess(orderId: string, userId: string, role: string) {
  const admin = createAdminClient();
  const { data: order, error } = await admin
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();

  if (error || !order) throw new AppError("Order not found.", "NOT_FOUND", 404);

  const isAdmin = role === "admin" || role === "owner";
  const isCustomer = order.customer_id === userId;
  let isMerchant = false;
  if (!isCustomer && !isAdmin) {
    const { data: biz } = await admin
      .from("businesses")
      .select("id")
      .eq("id", order.business_id)
      .eq("owner_profile_id", userId)
      .maybeSingle();
    isMerchant = Boolean(biz);
  }

  if (!isCustomer && !isMerchant && !isAdmin) {
    throw new AppError("You do not have permission to access this order.", "FORBIDDEN", 403);
  }

  return { admin, order, isCustomer, isMerchant, isAdmin };
}

export async function scheduleOrderFulfillmentAction(params: {
  orderId: string;
  fulfillmentMethod: "pickup" | "delivery";
  deliveryAddress?: string;
  pickupLocation?: string;
  scheduledDate: string;
  timeSlot: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer", "merchant", "admin", "owner"]);
    if (!params.scheduledDate) {
      throw new AppError("Select a pickup or delivery date.", "VALIDATION_ERROR", 400);
    }
    if (!params.timeSlot.trim()) {
      throw new AppError("Select a time slot.", "VALIDATION_ERROR", 400);
    }
    if (params.fulfillmentMethod === "delivery" && !params.deliveryAddress?.trim()) {
      throw new AppError("Enter a delivery address.", "VALIDATION_ERROR", 400);
    }

    const { admin, order, isMerchant } = await assertOrderAccess(
      params.orderId,
      auth.userId,
      auth.profile.role
    );

    if (["completed", "cancelled"].includes(order.status)) {
      throw new AppError("Completed or cancelled orders cannot be rescheduled.", "INVALID_STATE", 400);
    }

    const now = new Date().toISOString();
    const { error } = await admin
      .from("orders")
      .update({
        fulfillment_method: params.fulfillmentMethod,
        delivery_address: params.deliveryAddress?.trim() || order.delivery_address || null,
        pickup_location: params.pickupLocation?.trim() || order.pickup_location || null,
        scheduled_date: params.scheduledDate,
        time_slot: params.timeSlot.trim(),
        merchant_schedule_confirmed: isMerchant ? true : false,
        merchant_confirmed_at: isMerchant ? now : null,
        status: "scheduled",
        updated_at: now,
      })
      .eq("id", order.id);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    const { data: biz } = await admin
      .from("businesses")
      .select("owner_profile_id, name")
      .eq("id", order.business_id)
      .maybeSingle<{ owner_profile_id: string; name: string }>();

    const recipientId = isMerchant ? order.customer_id : biz?.owner_profile_id;
    if (recipientId) {
      await notify({
        userId: recipientId,
        eventType: "OFFER_SELECTED",
        title: `${params.fulfillmentMethod === "pickup" ? "Pickup" : "Delivery"} schedule updated`,
        body: `Scheduled for ${params.scheduledDate} (${params.timeSlot.trim()}).`,
        actionUrl: isMerchant ? `/app/customer/orders/${order.id}` : `/app/business/orders/${order.id}`,
      });
    }

    revalidatePath(`/app/customer/orders/${order.id}`);
    revalidatePath(`/app/business/orders/${order.id}`);
    revalidatePath("/app/customer/orders");
    revalidatePath("/app/business/orders");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function confirmOrderScheduleAction(orderId: string): Promise<ActionResult> {
  try {
    const auth = await assertRole(["merchant", "admin", "owner"]);
    const { admin, order, isMerchant, isAdmin } = await assertOrderAccess(
      orderId,
      auth.userId,
      auth.profile.role
    );
    if (!isMerchant && !isAdmin) {
      throw new AppError("Only the seller can confirm the pickup/delivery schedule.", "FORBIDDEN", 403);
    }

    const now = new Date().toISOString();
    const { error } = await admin
      .from("orders")
      .update({
        merchant_schedule_confirmed: true,
        merchant_confirmed_at: now,
        status: order.status === "confirmed" ? "scheduled" : order.status,
        updated_at: now,
      })
      .eq("id", order.id);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    await notify({
      userId: order.customer_id,
      eventType: "OFFER_SELECTED",
      title: "Seller confirmed your order schedule",
      body: `Your ${order.fulfillment_method} schedule has been confirmed by the seller.`,
      actionUrl: `/app/customer/orders/${order.id}`,
    });

    revalidatePath(`/app/customer/orders/${order.id}`);
    revalidatePath(`/app/business/orders/${order.id}`);
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateOrderProgressAction(params: {
  orderId: string;
  status: "in_progress" | "ready_for_pickup" | "out_for_delivery";
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["merchant", "admin", "owner"]);
    const { admin, order, isMerchant, isAdmin } = await assertOrderAccess(
      params.orderId,
      auth.userId,
      auth.profile.role
    );
    if (!isMerchant && !isAdmin) {
      throw new AppError("Only the seller can update order fulfillment status.", "FORBIDDEN", 403);
    }

    const { error } = await admin
      .from("orders")
      .update({ status: params.status, updated_at: new Date().toISOString() })
      .eq("id", order.id);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    const statusLabel = params.status.replace(/_/g, " ");
    await notify({
      userId: order.customer_id,
      eventType: "OFFER_SELECTED",
      title: `Order status: ${statusLabel}`,
      body: `Your order is now marked as ${statusLabel}.`,
      actionUrl: `/app/customer/orders/${order.id}`,
    });

    revalidatePath(`/app/customer/orders/${order.id}`);
    revalidatePath(`/app/business/orders/${order.id}`);
    revalidatePath("/app/customer/orders");
    revalidatePath("/app/business/orders");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function proposeOrderChangeAction(params: {
  orderId: string;
  proposedFulfillmentMethod?: "pickup" | "delivery" | null;
  proposedAddress?: string;
  proposedDate?: string;
  proposedTimeSlot?: string;
  proposedDeliveryFeeUgx?: number | null;
  reason: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer", "merchant", "admin", "owner"]);
    const reason = params.reason.trim();
    if (reason.length < 5) {
      throw new AppError("Explain why the order terms need to change (min 5 characters).", "VALIDATION_ERROR", 400);
    }

    const { admin, order, isCustomer } = await assertOrderAccess(
      params.orderId,
      auth.userId,
      auth.profile.role
    );

    if (["completed", "cancelled"].includes(order.status)) {
      throw new AppError("Cannot change a completed or cancelled order.", "INVALID_STATE", 400);
    }

    const { data: existingPending } = await admin
      .from("order_change_requests")
      .select("id")
      .eq("order_id", order.id)
      .eq("status", "pending")
      .maybeSingle();

    if (existingPending) {
      throw new AppError(
        "There is already a pending change request on this order. Resolve it before proposing another.",
        "CONFLICT",
        409
      );
    }

    const proposerRole = isCustomer ? "customer" : "merchant";
    const { error } = await admin.from("order_change_requests").insert({
      order_id: order.id,
      proposed_by: auth.userId,
      proposer_role: proposerRole,
      proposed_fulfillment_method: params.proposedFulfillmentMethod || null,
      proposed_address: params.proposedAddress?.trim() || null,
      proposed_date: params.proposedDate || null,
      proposed_time_slot: params.proposedTimeSlot?.trim() || null,
      proposed_delivery_fee_ugx:
        params.proposedDeliveryFeeUgx !== undefined && params.proposedDeliveryFeeUgx !== null
          ? Math.max(0, Math.round(Number(params.proposedDeliveryFeeUgx)))
          : null,
      reason,
      status: "pending",
    });

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    const { data: biz } = await admin
      .from("businesses")
      .select("owner_profile_id")
      .eq("id", order.business_id)
      .maybeSingle<{ owner_profile_id: string }>();

    const recipientId = proposerRole === "customer" ? biz?.owner_profile_id : order.customer_id;
    if (recipientId) {
      await notify({
        userId: recipientId,
        eventType: "OFFER_SELECTED",
        title: "Order change request awaiting your approval",
        body: `The ${proposerRole} proposed a change to the agreed order terms: ${reason}`,
        actionUrl:
          proposerRole === "customer"
            ? `/app/business/orders/${order.id}`
            : `/app/customer/orders/${order.id}`,
      });
    }

    revalidatePath(`/app/customer/orders/${order.id}`);
    revalidatePath(`/app/business/orders/${order.id}`);
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function respondToOrderChangeAction(params: {
  changeRequestId: string;
  decision: "approved" | "rejected";
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer", "merchant", "admin", "owner"]);
    const admin = createAdminClient();

    const { data: cr } = await admin
      .from("order_change_requests")
      .select("*")
      .eq("id", params.changeRequestId)
      .maybeSingle();

    if (!cr) throw new AppError("Change request not found.", "NOT_FOUND", 404);
    if (cr.status !== "pending") {
      throw new AppError("This change request has already been decided.", "INVALID_STATE", 400);
    }

    const { order, isAdmin } = await assertOrderAccess(cr.order_id, auth.userId, auth.profile.role);

    if (cr.proposed_by === auth.userId && !isAdmin) {
      throw new AppError(
        "Mutual approval required: only the other party can approve or reject this change.",
        "FORBIDDEN",
        403
      );
    }

    const now = new Date().toISOString();
    const { data: claimed } = await admin
      .from("order_change_requests")
      .update({
        status: params.decision,
        responded_by: auth.userId,
        responded_at: now,
      })
      .eq("id", cr.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();

    if (!claimed) {
      throw new AppError("This change request was already processed.", "CONFLICT", 409);
    }

    if (params.decision === "approved") {
      const nextMethod = cr.proposed_fulfillment_method ?? order.fulfillment_method;
      const nextDeliveryFee =
        cr.proposed_delivery_fee_ugx !== null && cr.proposed_delivery_fee_ugx !== undefined
          ? Number(cr.proposed_delivery_fee_ugx)
          : Number(order.accepted_delivery_fee_ugx);
      const feeDelta = nextDeliveryFee - Number(order.accepted_delivery_fee_ugx);
      const nextTotal = Math.max(0, Number(order.accepted_total_ugx) + feeDelta);

      await admin
        .from("orders")
        .update({
          fulfillment_method: nextMethod,
          delivery_address:
            nextMethod === "delivery"
              ? cr.proposed_address ?? order.delivery_address
              : order.delivery_address,
          pickup_location:
            nextMethod === "pickup"
              ? cr.proposed_address ?? order.pickup_location
              : order.pickup_location,
          scheduled_date: cr.proposed_date ?? order.scheduled_date,
          time_slot: cr.proposed_time_slot ?? order.time_slot,
          accepted_delivery_fee_ugx: nextDeliveryFee,
          accepted_total_ugx: nextTotal,
          status: cr.proposed_date ? "scheduled" : order.status,
          updated_at: now,
        })
        .eq("id", order.id);
    }

    await notify({
      userId: cr.proposed_by,
      eventType: "OFFER_SELECTED",
      title: `Order change ${params.decision}`,
      body: `Your proposed order update was ${params.decision}.`,
      actionUrl:
        cr.proposer_role === "customer"
          ? `/app/customer/orders/${order.id}`
          : `/app/business/orders/${order.id}`,
    });

    revalidatePath(`/app/customer/orders/${order.id}`);
    revalidatePath(`/app/business/orders/${order.id}`);
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}
