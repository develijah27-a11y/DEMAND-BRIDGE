"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertRole } from "@/modules/auth/session";
import { toActionError, AppError, type ActionResult } from "@/lib/errors";
import { notify, notifyAdminsAndOwners } from "@/modules/notifications/service";
import { writeAuditLog } from "@/modules/audit/logger";
import { trackPlatformEvent } from "@/modules/analytics/events";
import { ensureOrderFromQuotation } from "@/modules/orders/actions";
import { formatUGX } from "@/lib/utils";

export interface WalletRow {
  id: string;
  owner_type: "customer" | "merchant" | "platform";
  profile_id: string | null;
  business_id: string | null;
  currency: string;
  available_balance_ugx: number;
  escrow_balance_ugx: number;
  total_earned_ugx: number;
  total_fees_paid_ugx: number;
}

export async function getPlatformCommissionRate(): Promise<number> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("platform_settings")
    .select("value")
    .eq("key", "platform_commission_rate")
    .maybeSingle<{ value: { rate?: number } | null }>();
  const rate = Number(data?.value?.rate ?? 0.05);
  return Number.isFinite(rate) && rate >= 0 && rate <= 0.5 ? rate : 0.05;
}

export async function ensureCustomerWallet(profileId: string): Promise<WalletRow> {
  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("wallets")
    .select("*")
    .eq("owner_type", "customer")
    .eq("profile_id", profileId)
    .maybeSingle<WalletRow>();
  if (existing) return existing;

  const { data: created, error } = await admin
    .from("wallets")
    .insert({ owner_type: "customer", profile_id: profileId, currency: "UGX" })
    .select("*")
    .single<WalletRow>();
  if (error || !created) throw new AppError(error?.message || "Could not initialize customer wallet.", "DB_ERROR", 500);
  return created;
}

export async function ensureMerchantWallet(businessId: string): Promise<WalletRow> {
  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("wallets")
    .select("*")
    .eq("owner_type", "merchant")
    .eq("business_id", businessId)
    .maybeSingle<WalletRow>();
  if (existing) return existing;

  const { data: created, error } = await admin
    .from("wallets")
    .insert({ owner_type: "merchant", business_id: businessId, currency: "UGX" })
    .select("*")
    .single<WalletRow>();
  if (error || !created) throw new AppError(error?.message || "Could not initialize merchant wallet.", "DB_ERROR", 500);
  return created;
}

export async function ensurePlatformWallet(): Promise<WalletRow> {
  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("wallets")
    .select("*")
    .eq("owner_type", "platform")
    .maybeSingle<WalletRow>();
  if (existing) return existing;

  const { data: created, error } = await admin
    .from("wallets")
    .insert({ owner_type: "platform", currency: "UGX" })
    .select("*")
    .single<WalletRow>();
  if (error || !created) throw new AppError(error?.message || "Could not initialize platform wallet.", "DB_ERROR", 500);
  return created;
}

export async function requestCustomerTopupAction(params: {
  amountUgx: number;
  provider: "mtn_momo" | "airtel_money" | "bank_transfer";
  providerReference: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer", "admin", "owner"]);
    const amount = Math.round(Number(params.amountUgx));
    if (!Number.isFinite(amount) || amount < 1000) {
      throw new AppError("Minimum top-up is UGX 1,000.", "VALIDATION_ERROR", 400);
    }
    if (!params.providerReference.trim()) {
      throw new AppError("Enter your Mobile Money or Bank transaction reference.", "VALIDATION_ERROR", 400);
    }

    const wallet = await ensureCustomerWallet(auth.userId);
    const admin = createAdminClient();

    const { error } = await admin.from("wallet_transactions").insert({
      wallet_id: wallet.id,
      tx_type: "topup",
      amount_ugx: amount,
      balance_after_ugx: wallet.available_balance_ugx,
      description: `Wallet top-up via ${params.provider.replace(/_/g, " ")}`,
      status: "pending",
      provider: params.provider,
      provider_reference: params.providerReference.trim(),
      created_by: auth.userId,
    });

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    await notifyAdminsAndOwners({
      eventType: "BILLING_EVENT",
      title: "Customer wallet top-up pending",
      body: `Top-up of ${formatUGX(amount)} (${params.provider}) ref: ${params.providerReference.trim()}`,
      actionUrl: "/admin/wallet",
    });

    revalidatePath("/app/customer/wallet");
    revalidatePath("/admin/wallet");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function verifyCustomerTopupAction(
  txId: string,
  decision: "completed" | "failed"
): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    const { data: tx } = await admin
      .from("wallet_transactions")
      .select("id, wallet_id, amount_ugx, status, created_by")
      .eq("id", txId)
      .eq("tx_type", "topup")
      .single();

    if (!tx) throw new AppError("Top-up transaction not found.", "NOT_FOUND", 404);
    if (tx.status !== "pending") {
      throw new AppError("This top-up has already been processed.", "INVALID_STATE", 400);
    }

    if (decision === "completed") {
      const { data: claimed } = await admin
        .from("wallet_transactions")
        .update({ status: "completed" })
        .eq("id", txId)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();
      if (!claimed) {
        throw new AppError("This top-up has already been processed.", "CONFLICT", 409);
      }

      const { data: wallet } = await admin
        .from("wallets")
        .select("id, available_balance_ugx, profile_id")
        .eq("id", tx.wallet_id)
        .single();
      if (!wallet) throw new AppError("Wallet not found.", "NOT_FOUND", 404);

      const nextBalance = Number(wallet.available_balance_ugx) + Number(tx.amount_ugx);
      await admin
        .from("wallets")
        .update({ available_balance_ugx: nextBalance, updated_at: new Date().toISOString() })
        .eq("id", wallet.id);

      await admin
        .from("wallet_transactions")
        .update({ balance_after_ugx: nextBalance })
        .eq("id", txId);

      if (wallet.profile_id) {
        await notify({
          userId: wallet.profile_id,
          eventType: "BILLING_EVENT",
          title: "Wallet top-up confirmed",
          body: `${formatUGX(tx.amount_ugx)} has been added to your DemandBridge Wallet.`,
          actionUrl: "/app/customer/wallet",
        });
      }
    } else {
      const { data: claimed } = await admin
        .from("wallet_transactions")
        .update({ status: "failed" })
        .eq("id", txId)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();
      if (!claimed) {
        throw new AppError("This top-up has already been processed.", "CONFLICT", 409);
      }
    }

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: `WALLET_TOPUP_${decision.toUpperCase()}`,
      entityType: "wallet_transactions",
      entityId: txId,
      isSensitive: true,
    });

    revalidatePath("/admin/wallet");
    revalidatePath("/app/customer/wallet");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function payForOfferAction(params: {
  quotationId: string;
  paymentMethod: "wallet" | "mtn_momo" | "airtel_money" | "bank_transfer";
  providerReference?: string;
}): Promise<ActionResult<{ status: string }>> {
  try {
    const auth = await assertRole(["customer"]);
    const admin = createAdminClient();

    const { data: quote } = await admin
      .from("quotations")
      .select("id, request_id, business_id, lead_id, total_ugx, delivery_fee_ugx, delivery_timeline, availability_summary, warranty_terms, title")
      .eq("id", params.quotationId)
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

    const { data: existingPay } = await admin
      .from("order_payments")
      .select("id, status")
      .eq("quotation_id", quote.id)
      .maybeSingle();

    if (existingPay && existingPay.status !== "refunded") {
      throw new AppError("Payment has already been submitted for this offer.", "DUPLICATE", 400);
    }

    const gross = Number(quote.total_ugx);
    const feeRate = await getPlatformCommissionRate();
    const platformFee = Math.round(gross * feeRate);
    const merchantNet = Math.max(0, gross - platformFee);

    if (params.paymentMethod === "wallet") {
      const customerWallet = await ensureCustomerWallet(auth.userId);
      const currentCustBalance = Number(customerWallet.available_balance_ugx);
      if (currentCustBalance < gross) {
        throw new AppError(
          `Insufficient wallet balance (${formatUGX(currentCustBalance)}). Please top up your wallet or pay via MTN MoMo / Airtel Money.`,
          "INSUFFICIENT_FUNDS",
          402
        );
      }

      const nextCustBalance = currentCustBalance - gross;
      const { data: debited } = await admin
        .from("wallets")
        .update({ available_balance_ugx: nextCustBalance, updated_at: new Date().toISOString() })
        .eq("id", customerWallet.id)
        .eq("available_balance_ugx", currentCustBalance)
        .gte("available_balance_ugx", gross)
        .select("id")
        .maybeSingle();

      if (!debited) {
        throw new AppError(
          "Your wallet balance changed while processing. Refresh and try again.",
          "CONFLICT",
          409
        );
      }

      await admin.from("wallet_transactions").insert({
        wallet_id: customerWallet.id,
        tx_type: "order_payment_debit",
        amount_ugx: -gross,
        balance_after_ugx: nextCustBalance,
        reference_type: "quotation",
        reference_id: quote.id,
        description: `Escrow payment for "${req.title}"`,
        status: "completed",
        provider: "wallet",
        created_by: auth.userId,
      });

      const merchantWallet = await ensureMerchantWallet(quote.business_id);
      const nextEscrow = Number(merchantWallet.escrow_balance_ugx) + merchantNet;
      await admin
        .from("wallets")
        .update({ escrow_balance_ugx: nextEscrow, updated_at: new Date().toISOString() })
        .eq("id", merchantWallet.id);

      await admin.from("wallet_transactions").insert({
        wallet_id: merchantWallet.id,
        tx_type: "escrow_hold",
        amount_ugx: merchantNet,
        balance_after_ugx: merchantWallet.available_balance_ugx,
        reference_type: "quotation",
        reference_id: quote.id,
        description: `Held in escrow for "${req.title}" (net after ${Math.round(feeRate * 100)}% platform fee)`,
        status: "pending",
        provider: "wallet",
        created_by: auth.userId,
      });

      await admin.from("order_payments").upsert(
        {
          quotation_id: quote.id,
          request_id: quote.request_id,
          customer_id: auth.userId,
          business_id: quote.business_id,
          payment_method: "wallet",
          gross_amount_ugx: gross,
          platform_fee_rate: feeRate,
          platform_fee_ugx: platformFee,
          merchant_net_ugx: merchantNet,
          status: "held_in_escrow",
          paid_at: new Date().toISOString(),
        },
        { onConflict: "quotation_id" }
      );

      // Select offer & unlock seller chat
      const now = new Date().toISOString();
      await admin.from("quotations").update({ status: "selected", selected_at: now }).eq("id", quote.id);
      await admin
        .from("quotations")
        .update({ status: "rejected" })
        .eq("request_id", quote.request_id)
        .neq("id", quote.id)
        .in("status", ["submitted", "viewed", "shortlisted"]);
      await admin.from("purchase_requests").update({ status: "selected" }).eq("id", quote.request_id);
      await admin.from("leads").update({ contact_unlocked: true }).eq("id", quote.lead_id);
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
        .maybeSingle<{ id: string }>();

      await ensureOrderFromQuotation({
        admin,
        quotationId: quote.id,
        requestId: quote.request_id,
        leadId: quote.lead_id,
        customerId: auth.userId,
        businessId: quote.business_id,
        conversationId: conv?.id ?? null,
        acceptedTotalUgx: gross,
        acceptedDeliveryFeeUgx: Number(quote.delivery_fee_ugx ?? 0),
        acceptedTermsSnapshot: {
          delivery_timeline: quote.delivery_timeline,
          availability_summary: quote.availability_summary,
          warranty_terms: quote.warranty_terms,
        },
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
          title: "Customer paid into Escrow!",
          body: `${formatUGX(gross)} is secured in escrow for "${req.title}". Deliver to receive ${formatUGX(merchantNet)} in your wallet.`,
          actionUrl: "/app/business/orders",
        });
      }

      revalidatePath(`/app/customer/offers/${quote.id}`);
      revalidatePath("/app/customer/orders");
      revalidatePath("/app/business/orders");
      revalidatePath("/app/customer/wallet");
      revalidatePath("/app/business/wallet");
      return { ok: true, data: { status: "held_in_escrow" } };
    }

    // External MoMo / Airtel / Bank payment -> pending admin verification
    if (!params.providerReference?.trim()) {
      throw new AppError("Enter your Mobile Money or Bank transaction reference.", "VALIDATION_ERROR", 400);
    }

    await admin.from("order_payments").upsert(
      {
        quotation_id: quote.id,
        request_id: quote.request_id,
        customer_id: auth.userId,
        business_id: quote.business_id,
        payment_method: params.paymentMethod,
        provider_reference: params.providerReference.trim(),
        gross_amount_ugx: gross,
        platform_fee_rate: feeRate,
        platform_fee_ugx: platformFee,
        merchant_net_ugx: merchantNet,
        status: "pending_verification",
      },
      { onConflict: "quotation_id" }
    );

    await notifyAdminsAndOwners({
      eventType: "BILLING_EVENT",
      title: "Order payment awaiting verification",
      body: `${formatUGX(gross)} via ${params.paymentMethod} (Ref: ${params.providerReference.trim()}) for "${req.title}"`,
      actionUrl: "/admin/wallet",
    });

    revalidatePath(`/app/customer/offers/${quote.id}`);
    revalidatePath("/admin/wallet");
    return { ok: true, data: { status: "pending_verification" } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function verifyOrderPaymentAction(
  orderPaymentId: string,
  decision: "held_in_escrow" | "refunded"
): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    const { data: op } = await admin
      .from("order_payments")
      .select("*, quotations(lead_id), purchase_requests(title)")
      .eq("id", orderPaymentId)
      .single();

    if (!op) throw new AppError("Order payment not found.", "NOT_FOUND", 404);
    if (op.status !== "pending_verification") {
      throw new AppError("Payment is no longer pending verification.", "INVALID_STATE", 400);
    }

    if (decision === "held_in_escrow") {
      const now = new Date().toISOString();
      const { data: claimed } = await admin
        .from("order_payments")
        .update({ status: "held_in_escrow", paid_at: now, updated_at: now })
        .eq("id", op.id)
        .eq("status", "pending_verification")
        .select("id")
        .maybeSingle();
      if (!claimed) {
        throw new AppError("Payment is no longer pending verification.", "CONFLICT", 409);
      }

      const merchantWallet = await ensureMerchantWallet(op.business_id);
      const nextEscrow = Number(merchantWallet.escrow_balance_ugx) + Number(op.merchant_net_ugx);
      await admin
        .from("wallets")
        .update({ escrow_balance_ugx: nextEscrow, updated_at: now })
        .eq("id", merchantWallet.id);

      const reqTitle = (op.purchase_requests as { title?: string } | null)?.title ?? "Customer Order";
      const leadId = (op.quotations as { lead_id?: string } | null)?.lead_id;

      await admin.from("wallet_transactions").insert({
        wallet_id: merchantWallet.id,
        tx_type: "escrow_hold",
        amount_ugx: op.merchant_net_ugx,
        balance_after_ugx: merchantWallet.available_balance_ugx,
        reference_type: "quotation",
        reference_id: op.quotation_id,
        description: `Verified payment held in escrow for "${reqTitle}"`,
        status: "pending",
        provider: op.payment_method,
        provider_reference: op.provider_reference,
        created_by: auth.userId,
      });

      await admin.from("quotations").update({ status: "selected", selected_at: now }).eq("id", op.quotation_id);
      await admin.from("purchase_requests").update({ status: "selected" }).eq("id", op.request_id);
      let convId: string | null = null;
      if (leadId) {
        await admin.from("leads").update({ contact_unlocked: true }).eq("id", leadId);
        const { data: conv } = await admin
          .from("conversations")
          .upsert(
            {
              request_id: op.request_id,
              lead_id: leadId,
              customer_id: op.customer_id,
              business_id: op.business_id,
              is_active: true,
            },
            { onConflict: "lead_id" }
          )
          .select("id")
          .maybeSingle<{ id: string }>();
        convId = conv?.id ?? null;

        await ensureOrderFromQuotation({
          admin,
          quotationId: op.quotation_id,
          requestId: op.request_id,
          leadId,
          customerId: op.customer_id,
          businessId: op.business_id,
          conversationId: convId,
          acceptedTotalUgx: Number(op.gross_amount_ugx),
        });
      }

      const { data: biz } = await admin
        .from("businesses")
        .select("owner_profile_id")
        .eq("id", op.business_id)
        .single();
      if (biz?.owner_profile_id) {
        await notify({
          userId: biz.owner_profile_id,
          eventType: "OFFER_SELECTED",
          title: "Payment verified in Escrow",
          body: `${formatUGX(op.gross_amount_ugx)} verified for "${reqTitle}". Deliver to unlock ${formatUGX(op.merchant_net_ugx)}.`,
          actionUrl: "/app/business/orders",
        });
      }
    } else {
      const { data: claimed } = await admin
        .from("order_payments")
        .update({ status: "refunded", updated_at: new Date().toISOString() })
        .eq("id", op.id)
        .eq("status", "pending_verification")
        .select("id")
        .maybeSingle();
      if (!claimed) {
        throw new AppError("Payment is no longer pending verification.", "CONFLICT", 409);
      }
    }

    revalidatePath("/admin/wallet");
    revalidatePath(`/app/customer/offers/${op.quotation_id}`);
    revalidatePath("/app/business/wallet");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

async function executeEscrowRelease(params: {
  admin: ReturnType<typeof createAdminClient>;
  op: {
    id: string;
    quotation_id: string;
    request_id: string;
    customer_id: string;
    business_id: string;
    gross_amount_ugx: number;
    platform_fee_rate: number;
    platform_fee_ugx: number;
    merchant_net_ugx: number;
    quotations?: { lead_id?: string } | { lead_id?: string }[] | null;
    purchase_requests?: { title?: string } | { title?: string }[] | null;
  };
  actorId: string;
}) {
  const { admin, op, actorId } = params;
  const now = new Date().toISOString();
  const merchantNet = Number(op.merchant_net_ugx);
  const platformFee = Number(op.platform_fee_ugx);
  const reqObj = Array.isArray(op.purchase_requests)
    ? op.purchase_requests[0]
    : op.purchase_requests;
  const quoteObj = Array.isArray(op.quotations) ? op.quotations[0] : op.quotations;
  const reqTitle = reqObj?.title ?? "Order";

  const { data: claimedRelease } = await admin
    .from("order_payments")
    .update({ status: "released_to_merchant", released_at: now, updated_at: now })
    .eq("id", op.id)
    .in("status", ["held_in_escrow", "disputed"])
    .select("id")
    .maybeSingle();

  if (!claimedRelease) {
    throw new AppError("Order funds have already been released or refunded.", "CONFLICT", 409);
  }

  // 1. Release net amount to Merchant Wallet
  const merchantWallet = await ensureMerchantWallet(op.business_id);
  const nextMerchAvail = Number(merchantWallet.available_balance_ugx) + merchantNet;
  const nextMerchEscrow = Math.max(0, Number(merchantWallet.escrow_balance_ugx) - merchantNet);

  await admin
    .from("wallets")
    .update({
      available_balance_ugx: nextMerchAvail,
      escrow_balance_ugx: nextMerchEscrow,
      total_earned_ugx: Number(merchantWallet.total_earned_ugx) + merchantNet,
      total_fees_paid_ugx: Number(merchantWallet.total_fees_paid_ugx) + platformFee,
      updated_at: now,
    })
    .eq("id", merchantWallet.id);

  await admin.from("wallet_transactions").insert({
    wallet_id: merchantWallet.id,
    tx_type: "sale_credit",
    amount_ugx: merchantNet,
    balance_after_ugx: nextMerchAvail,
    reference_type: "order_payment",
    reference_id: op.id,
    description: `Sale released for "${reqTitle}" (after ${formatUGX(platformFee)} platform fee)`,
    status: "completed",
    created_by: actorId,
  });

  // 2. Credit Platform Fee to Admin/Platform Wallet
  const platformWallet = await ensurePlatformWallet();
  const nextPlatAvail = Number(platformWallet.available_balance_ugx) + platformFee;
  await admin
    .from("wallets")
    .update({
      available_balance_ugx: nextPlatAvail,
      total_earned_ugx: Number(platformWallet.total_earned_ugx) + platformFee,
      updated_at: now,
    })
    .eq("id", platformWallet.id);

  await admin.from("wallet_transactions").insert({
    wallet_id: platformWallet.id,
    tx_type: "platform_fee_credit",
    amount_ugx: platformFee,
    balance_after_ugx: nextPlatAvail,
    reference_type: "order_payment",
    reference_id: op.id,
    description: `Platform fee (${Math.round(Number(op.platform_fee_rate) * 100)}%) from "${reqTitle}"`,
    status: "completed",
    created_by: actorId,
  });

  // 3. Mark lead, request, order, and outcome complete
  try {
    await admin
      .from("orders")
      .update({ status: "completed", updated_at: now })
      .eq("quotation_id", op.quotation_id);
  } catch {
    // Migration 0015 optional
  }

  if (quoteObj?.lead_id) {
    await admin.from("leads").update({ status: "won", won_at: now }).eq("id", quoteObj.lead_id);
  }
  await admin.from("purchase_requests").update({ status: "fulfilled" }).eq("id", op.request_id);
  await admin.from("transaction_outcomes").upsert(
    {
      request_id: op.request_id,
      selected_quotation_id: op.quotation_id,
      business_id: op.business_id,
      customer_id: op.customer_id,
      status: "confirmed_sale",
      agreed_amount_ugx: op.gross_amount_ugx,
      customer_confirmed_at: now,
    },
    { onConflict: "request_id" }
  );

  const { data: biz } = await admin
    .from("businesses")
    .select("owner_profile_id")
    .eq("id", op.business_id)
    .single();
  if (biz?.owner_profile_id) {
    await notify({
      userId: biz.owner_profile_id,
      eventType: "BILLING_EVENT",
      title: "Funds released to your wallet!",
      body: `${formatUGX(merchantNet)} from "${reqTitle}" is now available to withdraw (${formatUGX(platformFee)} platform fee deducted).`,
      actionUrl: "/app/business/wallet",
    });
  }

  await trackPlatformEvent({
    eventName: "PURCHASE_CONFIRMED",
    actorId,
    requestId: op.request_id,
    businessId: op.business_id,
    metadata: { gross_ugx: op.gross_amount_ugx, fee_ugx: platformFee, net_ugx: merchantNet },
  });
}

export async function confirmDeliveryAndReleaseFundsAction(
  quotationId: string
): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer", "admin", "owner"]);
    const admin = createAdminClient();

    const { data: op } = await admin
      .from("order_payments")
      .select("*, quotations(lead_id), purchase_requests(title)")
      .eq("quotation_id", quotationId)
      .single();

    if (!op) throw new AppError("No payment found for this order.", "NOT_FOUND", 404);
    if (auth.profile.role === "customer" && op.customer_id !== auth.userId) {
      throw new AppError("Unauthorized.", "FORBIDDEN", 403);
    }
    if (op.status !== "held_in_escrow") {
      throw new AppError("Funds can only be released from escrow.", "INVALID_STATE", 400);
    }

    await executeEscrowRelease({ admin, op, actorId: auth.userId });

    revalidatePath(`/app/customer/offers/${quotationId}`);
    revalidatePath("/app/business/wallet");
    revalidatePath("/app/business");
    revalidatePath("/admin/wallet");
    revalidatePath("/owner");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function requestMerchantPayoutAction(params: {
  amountUgx: number;
  payoutMethod: "mtn_momo" | "airtel_money" | "bank_transfer";
  accountNumber: string;
  accountName: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["merchant", "admin", "owner"]);
    const amount = Math.round(Number(params.amountUgx));
    if (!Number.isFinite(amount) || amount < 5000) {
      throw new AppError("Minimum withdrawal is UGX 5,000.", "VALIDATION_ERROR", 400);
    }
    if (!params.accountNumber.trim() || !params.accountName.trim()) {
      throw new AppError("Enter destination account number and account name.", "VALIDATION_ERROR", 400);
    }

    const admin = createAdminClient();
    const { data: biz } = await admin
      .from("businesses")
      .select("id, name")
      .eq("owner_profile_id", auth.userId)
      .is("deleted_at", null)
      .maybeSingle<{ id: string; name: string }>();

    if (!biz) throw new AppError("Business profile not found.", "NOT_FOUND", 404);

    const wallet = await ensureMerchantWallet(biz.id);
    const currentBalance = Number(wallet.available_balance_ugx);
    if (currentBalance < amount) {
      throw new AppError("Requested amount exceeds your available wallet balance.", "INSUFFICIENT_FUNDS", 402);
    }

    const nextBalance = currentBalance - amount;
    const { data: debited } = await admin
      .from("wallets")
      .update({ available_balance_ugx: nextBalance, updated_at: new Date().toISOString() })
      .eq("id", wallet.id)
      .eq("available_balance_ugx", currentBalance)
      .gte("available_balance_ugx", amount)
      .select("id")
      .maybeSingle();

    if (!debited) {
      throw new AppError("Your wallet balance changed while processing. Please try again.", "CONFLICT", 409);
    }

    const { data: payout, error } = await admin
      .from("payout_requests")
      .insert({
        wallet_id: wallet.id,
        business_id: biz.id,
        requested_by: auth.userId,
        amount_ugx: amount,
        payout_method: params.payoutMethod,
        account_number: params.accountNumber.trim(),
        account_name: params.accountName.trim(),
        status: "pending",
      })
      .select("id")
      .single();

    if (error || !payout) throw new AppError(error?.message || "Could not create payout request.", "DB_ERROR", 500);

    await admin.from("wallet_transactions").insert({
      wallet_id: wallet.id,
      tx_type: "payout_debit",
      amount_ugx: -amount,
      balance_after_ugx: nextBalance,
      reference_type: "payout_request",
      reference_id: payout.id,
      description: `Withdrawal request to ${params.payoutMethod.replace(/_/g, " ")} (${params.accountNumber.trim()})`,
      status: "pending",
      provider: params.payoutMethod,
      created_by: auth.userId,
    });

    await notifyAdminsAndOwners({
      eventType: "BILLING_EVENT",
      title: "Merchant withdrawal requested",
      body: `${biz.name} requested ${formatUGX(amount)} to ${params.payoutMethod} (${params.accountNumber.trim()}).`,
      actionUrl: "/admin/wallet",
    });

    revalidatePath("/app/business/wallet");
    revalidatePath("/admin/wallet");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function processMerchantPayoutAction(params: {
  payoutId: string;
  decision: "paid" | "rejected";
  providerReference?: string;
  adminNotes?: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    const { data: payout } = await admin
      .from("payout_requests")
      .select("*, businesses(owner_profile_id, name)")
      .eq("id", params.payoutId)
      .single();

    if (!payout) throw new AppError("Payout request not found.", "NOT_FOUND", 404);
    if (payout.status !== "pending" && payout.status !== "processing") {
      throw new AppError("This payout has already been finalized.", "INVALID_STATE", 400);
    }

    const now = new Date().toISOString();

    if (params.decision === "paid") {
      const { data: claimedPayout } = await admin
        .from("payout_requests")
        .update({
          status: "paid",
          provider_reference: params.providerReference?.trim() || null,
          admin_notes: params.adminNotes?.trim() || null,
          processed_by: auth.userId,
          processed_at: now,
          updated_at: now,
        })
        .eq("id", payout.id)
        .in("status", ["pending", "processing"])
        .select("id")
        .maybeSingle();
      if (!claimedPayout) {
        throw new AppError("This payout has already been finalized.", "CONFLICT", 409);
      }

      await admin
        .from("wallet_transactions")
        .update({ status: "completed", provider_reference: params.providerReference?.trim() || null })
        .eq("reference_id", payout.id)
        .eq("tx_type", "payout_debit");
    } else {
      const { data: claimedReject } = await admin
        .from("payout_requests")
        .update({
          status: "rejected",
          admin_notes: params.adminNotes?.trim() || null,
          processed_by: auth.userId,
          processed_at: now,
          updated_at: now,
        })
        .eq("id", payout.id)
        .in("status", ["pending", "processing"])
        .select("id")
        .maybeSingle();
      if (!claimedReject) {
        throw new AppError("This payout has already been finalized.", "CONFLICT", 409);
      }

      // Refund locked balance back to merchant wallet
      const { data: wallet } = await admin
        .from("wallets")
        .select("id, available_balance_ugx")
        .eq("id", payout.wallet_id)
        .single();

      if (wallet) {
        const refundedBalance = Number(wallet.available_balance_ugx) + Number(payout.amount_ugx);
        await admin
          .from("wallets")
          .update({ available_balance_ugx: refundedBalance, updated_at: now })
          .eq("id", wallet.id);

        await admin.from("wallet_transactions").insert({
          wallet_id: wallet.id,
          tx_type: "refund_credit",
          amount_ugx: payout.amount_ugx,
          balance_after_ugx: refundedBalance,
          reference_type: "payout_request",
          reference_id: payout.id,
          description: `Payout rejected & refunded: ${params.adminNotes?.trim() || "Rejected by admin"}`,
          status: "completed",
          created_by: auth.userId,
        });
      }
    }

    const biz = payout.businesses as { owner_profile_id?: string; name?: string } | null;
    if (biz?.owner_profile_id) {
      await notify({
        userId: biz.owner_profile_id,
        eventType: "BILLING_EVENT",
        title: params.decision === "paid" ? "Payout sent!" : "Payout request returned",
        body:
          params.decision === "paid"
            ? `${formatUGX(payout.amount_ugx)} has been sent to ${payout.account_number}.`
            : `${formatUGX(payout.amount_ugx)} was returned to your available wallet balance.`,
        actionUrl: "/app/business/wallet",
      });
    }

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: `MERCHANT_PAYOUT_${params.decision.toUpperCase()}`,
      entityType: "payout_requests",
      entityId: payout.id,
      isSensitive: true,
    });

    revalidatePath("/admin/wallet");
    revalidatePath("/app/business/wallet");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updatePlatformCommissionRateAction(
  ratePercent: number
): Promise<ActionResult<{ ratePercent: number }>> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const pct = Number(ratePercent);
    if (!Number.isFinite(pct) || pct < 0 || pct > 30) {
      throw new AppError("Commission rate must be between 0% and 30%.", "VALIDATION_ERROR", 400);
    }

    const rate = Math.round(pct * 100) / 10000;
    const admin = createAdminClient();

    const { error } = await admin.from("platform_settings").upsert(
      {
        key: "platform_commission_rate",
        value: { rate },
        description: "Platform fee rate deducted from completed order payments before merchant payout",
        updated_by: auth.userId,
      },
      { onConflict: "key" }
    );
    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: "COMMISSION_RATE_UPDATED",
      entityType: "platform_settings",
      details: { rate_percent: pct, rate },
      isSensitive: true,
    });

    revalidatePath("/admin/wallet");
    revalidatePath("/app/business/wallet");
    revalidatePath("/owner");
    return { ok: true, data: { ratePercent: pct } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function disputeOrderPaymentAction(params: {
  quotationId: string;
  reason: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer"]);
    const reason = params.reason.trim();
    if (reason.length < 5) {
      throw new AppError("Describe the delivery issue (minimum 5 characters).", "VALIDATION_ERROR", 400);
    }

    const admin = createAdminClient();
    const { data: op } = await admin
      .from("order_payments")
      .select("id, request_id, customer_id, business_id, gross_amount_ugx, status, purchase_requests(title)")
      .eq("quotation_id", params.quotationId)
      .single();

    if (!op) throw new AppError("Order payment not found.", "NOT_FOUND", 404);
    if (op.customer_id !== auth.userId) {
      throw new AppError("Unauthorized.", "FORBIDDEN", 403);
    }
    if (op.status !== "held_in_escrow") {
      throw new AppError("Only orders held in escrow can be disputed.", "INVALID_STATE", 400);
    }

    const reqTitle =
      (Array.isArray(op.purchase_requests) ? op.purchase_requests[0] : op.purchase_requests)
        ?.title ?? "Order";

    const { error: updErr } = await admin
      .from("order_payments")
      .update({ status: "disputed", updated_at: new Date().toISOString() })
      .eq("id", op.id);
    if (updErr) throw new AppError(updErr.message, "DB_ERROR", 500);

    await admin.from("complaints").insert({
      reporter_id: auth.userId,
      against_business_id: op.business_id,
      request_id: op.request_id,
      subject: `Escrow delivery dispute: ${reqTitle}`,
      description: reason,
      status: "open",
    });

    const { data: biz } = await admin
      .from("businesses")
      .select("owner_profile_id, name")
      .eq("id", op.business_id)
      .single();

    if (biz?.owner_profile_id) {
      await notify({
        userId: biz.owner_profile_id,
        eventType: "ESCROW_DISPUTE",
        title: "Escrow delivery issue reported",
        body: `A customer reported an issue with "${reqTitle}" (${formatUGX(op.gross_amount_ugx)} frozen in escrow): ${reason}`,
        actionUrl: "/app/business/wallet",
      });
    }

    await notifyAdminsAndOwners({
      eventType: "ESCROW_DISPUTE",
      title: "Escrow dispute requires review",
      body: `Customer disputed "${reqTitle}" (${formatUGX(op.gross_amount_ugx)}) with ${biz?.name ?? "merchant"}: ${reason}`,
      actionUrl: "/admin/wallet",
    });

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: "ESCROW_DISPUTE_OPENED",
      entityType: "order_payments",
      entityId: op.id,
      details: { reason },
    });

    revalidatePath(`/app/customer/offers/${params.quotationId}`);
    revalidatePath("/admin/wallet");
    revalidatePath("/admin/complaints");
    revalidatePath("/app/business/wallet");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function resolveEscrowDisputeAction(params: {
  orderPaymentId: string;
  decision: "refund_customer" | "release_merchant";
  notes?: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["admin", "owner"]);
    const admin = createAdminClient();

    const { data: op } = await admin
      .from("order_payments")
      .select("*, quotations(lead_id), purchase_requests(title)")
      .eq("id", params.orderPaymentId)
      .single();

    if (!op) throw new AppError("Order payment not found.", "NOT_FOUND", 404);
    if (op.status !== "disputed" && op.status !== "held_in_escrow") {
      throw new AppError("This order is no longer held in escrow.", "INVALID_STATE", 400);
    }

    const now = new Date().toISOString();
    const reqObj = Array.isArray(op.purchase_requests)
      ? op.purchase_requests[0]
      : op.purchase_requests;
    const reqTitle = reqObj?.title ?? "Order";

    if (params.decision === "release_merchant") {
      await executeEscrowRelease({ admin, op, actorId: auth.userId });

      await admin
        .from("complaints")
        .update({
          status: "resolved",
          resolution_notes: params.notes?.trim() || "Escrow released to merchant by admin.",
          resolved_by: auth.userId,
          resolved_at: now,
        })
        .eq("request_id", op.request_id)
        .eq("status", "open");

      await notify({
        userId: op.customer_id,
        eventType: "BILLING_EVENT",
        title: "Escrow dispute resolved",
        body: `Your escrow dispute for "${reqTitle}" was resolved and funds were released to the seller.`,
        actionUrl: `/app/customer/offers/${op.quotation_id}`,
      });
    } else {
      const { data: claimedRefund } = await admin
        .from("order_payments")
        .update({ status: "refunded", updated_at: now })
        .eq("id", op.id)
        .in("status", ["held_in_escrow", "disputed"])
        .select("id")
        .maybeSingle();

      if (!claimedRefund) {
        throw new AppError("This order has already been settled or refunded.", "CONFLICT", 409);
      }

      const merchantWallet = await ensureMerchantWallet(op.business_id);
      const nextMerchEscrow = Math.max(
        0,
        Number(merchantWallet.escrow_balance_ugx) - Number(op.merchant_net_ugx)
      );
      await admin
        .from("wallets")
        .update({ escrow_balance_ugx: nextMerchEscrow, updated_at: now })
        .eq("id", merchantWallet.id);

      const customerWallet = await ensureCustomerWallet(op.customer_id);
      const nextCustBalance =
        Number(customerWallet.available_balance_ugx) + Number(op.gross_amount_ugx);
      await admin
        .from("wallets")
        .update({ available_balance_ugx: nextCustBalance, updated_at: now })
        .eq("id", customerWallet.id);

      await admin.from("wallet_transactions").insert({
        wallet_id: customerWallet.id,
        tx_type: "refund_credit",
        amount_ugx: op.gross_amount_ugx,
        balance_after_ugx: nextCustBalance,
        reference_type: "order_payment",
        reference_id: op.id,
        description: `Escrow refund for "${reqTitle}"`,
        status: "completed",
        created_by: auth.userId,
      });

      await admin
        .from("purchase_requests")
        .update({ status: "cancelled" })
        .eq("id", op.request_id);

      try {
        await admin
          .from("orders")
          .update({ status: "cancelled", updated_at: now })
          .eq("quotation_id", op.quotation_id);
      } catch {
        // Migration 0015 optional
      }

      await admin
        .from("complaints")
        .update({
          status: "resolved",
          resolution_notes: params.notes?.trim() || "Full refund issued to customer wallet.",
          resolved_by: auth.userId,
          resolved_at: now,
        })
        .eq("request_id", op.request_id)
        .eq("status", "open");

      await notify({
        userId: op.customer_id,
        eventType: "ORDER_REFUNDED",
        title: "Refund credited to your wallet",
        body: `${formatUGX(op.gross_amount_ugx)} for "${reqTitle}" has been refunded to your DemandBridge Wallet.`,
        actionUrl: "/app/customer/wallet",
      });

      const { data: biz } = await admin
        .from("businesses")
        .select("owner_profile_id")
        .eq("id", op.business_id)
        .single();
      if (biz?.owner_profile_id) {
        await notify({
          userId: biz.owner_profile_id,
          eventType: "ORDER_REFUNDED",
          title: "Escrow order refunded to customer",
          body: `Admin refunded ${formatUGX(op.gross_amount_ugx)} for "${reqTitle}" back to the customer.`,
          actionUrl: "/app/business/wallet",
        });
      }
    }

    await writeAuditLog({
      actorId: auth.userId,
      actorRole: auth.profile.role,
      action: `ESCROW_DISPUTE_${params.decision.toUpperCase()}`,
      entityType: "order_payments",
      entityId: op.id,
      details: { notes: params.notes },
      isSensitive: true,
    });

    revalidatePath("/admin/wallet");
    revalidatePath("/admin/complaints");
    revalidatePath("/app/customer/wallet");
    revalidatePath(`/app/customer/offers/${op.quotation_id}`);
    revalidatePath("/app/business/wallet");
    revalidatePath("/app/business");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}
