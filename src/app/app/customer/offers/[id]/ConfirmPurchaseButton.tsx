"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Lock, Wallet } from "lucide-react";
import { confirmOfferPurchaseAction } from "@/modules/requests/actions";
import {
  confirmDeliveryAndReleaseFundsAction,
  disputeOrderPaymentAction,
  payForOfferAction,
} from "@/modules/wallets/actions";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldLabel, Input, Select, Textarea } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { formatUGX } from "@/lib/utils";

export function ConfirmPurchaseButton({
  quotationId,
  totalUgx,
  walletBalanceUgx,
  orderPaymentStatus,
}: {
  quotationId: string;
  totalUgx: number;
  walletBalanceUgx: number;
  orderPaymentStatus?: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [method, setMethod] = useState<"wallet" | "mtn_momo" | "airtel_money" | "bank_transfer" | "cod">(
    walletBalanceUgx >= totalUgx ? "wallet" : "mtn_momo"
  );
  const [reference, setReference] = useState("");
  const [loading, setLoading] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");
  const [disputing, setDisputing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    setLoading(true);
    setError(null);
    try {
      if (orderPaymentStatus === "held_in_escrow") {
        const res = await confirmDeliveryAndReleaseFundsAction(quotationId);
        if (!res.ok) {
          setError(res.error);
          toast.error("Could not release funds", res.error);
          return;
        }
        toast.success("Delivery confirmed!", "Funds have been released to the seller's wallet.");
        router.refresh();
        return;
      }

      if (method === "cod") {
        const res = await confirmOfferPurchaseAction(quotationId);
        if (!res.ok) {
          setError(res.error);
          toast.error("Could not confirm purchase", res.error);
          return;
        }
        toast.success("Purchase confirmed!", "The seller has been notified.");
        router.refresh();
        return;
      }

      const res = await payForOfferAction({
        quotationId,
        paymentMethod: method,
        providerReference: reference,
      });
      if (!res.ok) {
        setError(res.error);
        toast.error("Payment failed", res.error);
        return;
      }

      toast.success(
        res.data.status === "held_in_escrow" ? "Paid into Escrow!" : "Payment submitted!",
        res.data.status === "held_in_escrow"
          ? "Your money is safely held in Escrow until you confirm delivery."
          : "An admin will verify your reference and notify the seller."
      );
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to process payment.";
      setError(msg);
      toast.error("Action failed", msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleDisputeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setDisputing(true);
    setError(null);
    try {
      const res = await disputeOrderPaymentAction({
        quotationId,
        reason: disputeReason,
      });
      if (!res.ok) {
        setError(res.error);
        toast.error("Could not report issue", res.error);
        return;
      }
      toast.info("Escrow dispute opened", "Your funds remain frozen while an admin reviews your issue.");
      setDisputeOpen(false);
      setDisputeReason("");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not submit dispute.";
      setError(msg);
      toast.error("Action failed", msg);
    } finally {
      setDisputing(false);
    }
  }

  if (orderPaymentStatus === "disputed") {
    return (
      <Alert variant="info" title="Order Under Escrow Dispute Review">
        Your payment ({formatUGX(totalUgx)}) is safely frozen in Escrow while an administrator investigates your delivery report. You will be notified as soon as it is resolved.
      </Alert>
    );
  }

  if (orderPaymentStatus === "refunded") {
    return (
      <Alert variant="success" title="Order Refunded to Wallet">
        {formatUGX(totalUgx)} has been refunded to your DemandBridge Wallet. You can view your balance in{" "}
        <Link href="/app/customer/wallet" className="font-semibold underline">
          My Wallet
        </Link>
        .
      </Alert>
    );
  }

  if (orderPaymentStatus === "held_in_escrow") {
    return (
      <Card className="border-[#DC2626]/30 bg-[#DC2626]/5 dark:bg-[#EF4444]/10">
        <CardContent className="space-y-4 p-5">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
            <div>
              <p className="font-semibold text-[var(--text-primary)]">
                Payment Protected in Escrow ({formatUGX(totalUgx)})
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Your money is safely held by DemandBridge. Once you receive the item or service, tap below to release payment to the seller.
              </p>
            </div>
          </div>
          {error ? <Alert variant="error">{error}</Alert> : null}
          <Button
            type="button"
            loading={loading}
            onClick={handleConfirm}
            className="h-11 w-full text-sm font-semibold"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Confirm Delivery &amp; Release Payment to Seller
          </Button>

          <div className="border-t border-[var(--border-subtle)] pt-3">
            <button
              type="button"
              onClick={() => setDisputeOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:underline dark:text-amber-400"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {disputeOpen ? "Cancel delivery issue report" : "Report Delivery Issue / Request Refund"}
            </button>

            {disputeOpen ? (
              <form onSubmit={handleDisputeSubmit} className="mt-3 space-y-3">
                <div>
                  <FieldLabel htmlFor="dispute-reason">What went wrong with delivery?</FieldLabel>
                  <Textarea
                    id="dispute-reason"
                    required
                    minLength={5}
                    placeholder="Explain what happened (e.g., item was not delivered by deadline, wrong product delivered)."
                    value={disputeReason}
                    onChange={(e) => setDisputeReason(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="danger" size="sm" loading={disputing}>
                  Freeze Escrow &amp; Request Admin Review
                </Button>
              </form>
            ) : null}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (orderPaymentStatus === "pending_verification") {
    return (
      <Alert variant="info" title="Payment Pending Verification">
        We received your payment reference and are verifying it. Once confirmed, your money enters Escrow and the seller will deliver.
      </Alert>
    );
  }

  if (orderPaymentStatus === "released_to_merchant") {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#DC2626] dark:text-[#F87171]" />
            Pay &amp; Confirm Purchase
          </span>
          <Link
            href="/app/customer/wallet"
            className="text-xs font-medium text-[#DC2626] hover:underline dark:text-[#F87171]"
          >
            Wallet Balance: {formatUGX(walletBalanceUgx)}
          </Link>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? <Alert variant="error">{error}</Alert> : null}

        <div>
          <FieldLabel htmlFor="pay-method">Choose Payment Method</FieldLabel>
          <Select
            id="pay-method"
            value={method}
            onChange={(e) =>
              setMethod(
                e.target.value as "wallet" | "mtn_momo" | "airtel_money" | "bank_transfer" | "cod"
              )
            }
          >
            <option value="wallet">
              DemandBridge Wallet — Instant Escrow ({formatUGX(walletBalanceUgx)} available)
            </option>
            <option value="mtn_momo">MTN MoMo (Protected in Escrow)</option>
            <option value="airtel_money">Airtel Money (Protected in Escrow)</option>
            <option value="bank_transfer">Bank Transfer (Protected in Escrow)</option>
            <option value="cod">Pay Seller Directly on Delivery (No Escrow)</option>
          </Select>
        </div>

        {method === "wallet" && walletBalanceUgx < totalUgx ? (
          <Alert variant="error" title="Insufficient wallet balance">
            You need {formatUGX(totalUgx - walletBalanceUgx)} more to pay from your wallet.{" "}
            <Link href="/app/customer/wallet" className="font-semibold underline">
              Top Up Wallet
            </Link>{" "}
            or select MTN MoMo, Airtel Money, or Bank Transfer.
          </Alert>
        ) : null}

        {method !== "wallet" && method !== "cod" ? (
          <div>
            <FieldLabel htmlFor="pay-ref" required>Transaction Reference</FieldLabel>
            <Input
              id="pay-ref"
              required
              placeholder="Enter MTN/Airtel MoMo or Bank reference"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>
        ) : null}

        <Button
          type="button"
          loading={loading}
          disabled={method === "wallet" && walletBalanceUgx < totalUgx}
          onClick={handleConfirm}
          className="h-11 w-full text-sm font-semibold"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {method === "cod"
            ? "Confirm Purchase (Pay on Delivery)"
            : `Pay ${formatUGX(totalUgx)} into Escrow & Confirm`}
        </Button>
      </CardContent>
    </Card>
  );
}
