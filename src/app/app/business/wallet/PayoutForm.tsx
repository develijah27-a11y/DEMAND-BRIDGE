"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { requestMerchantPayoutAction } from "@/modules/wallets/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FieldLabel, Input, Select } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";

export function PayoutForm({ availableBalance }: { availableBalance: number }) {
  const router = useRouter();
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"mtn_momo" | "airtel_money" | "bank_transfer">("mtn_momo");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      const res = await requestMerchantPayoutAction({
        amountUgx: Number(amount),
        payoutMethod: method,
        accountNumber,
        accountName,
      });
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error });
        toast.error("Withdrawal failed", res.error);
        return;
      }
      const msg = "Withdrawal request submitted! Your payout will be processed by Admin.";
      setFeedback({ type: "success", text: msg });
      toast.success("Withdrawal requested", "You will be notified once funds are sent.");
      setAmount("");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not submit withdrawal.";
      setFeedback({ type: "error", text: msg });
      toast.error("Withdrawal failed", msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {feedback ? <Alert variant={feedback.type}>{feedback.text}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="payout-amount">Amount to Withdraw (UGX, min 5,000)</FieldLabel>
          <Input
            id="payout-amount"
            type="number"
            min="5000"
            max={availableBalance > 0 ? availableBalance : undefined}
            required
            placeholder="e.g. 100000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="payout-method">Receive Via</FieldLabel>
          <Select
            id="payout-method"
            value={method}
            onChange={(e) =>
              setMethod(e.target.value as "mtn_momo" | "airtel_money" | "bank_transfer")
            }
          >
            <option value="mtn_momo">MTN MoMo</option>
            <option value="airtel_money">Airtel Money</option>
            <option value="bank_transfer">Bank Transfer</option>
          </Select>
        </div>
        <div>
          <FieldLabel htmlFor="payout-acc">Phone / Bank Account Number</FieldLabel>
          <Input
            id="payout-acc"
            required
            placeholder="e.g. +256 772 000 000"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="payout-name">Registered Account Name</FieldLabel>
          <Input
            id="payout-name"
            required
            placeholder="e.g. Kampala Hardware Ltd"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
          />
        </div>
      </div>
      <Button type="submit" loading={loading} disabled={availableBalance < 5000}>
        Request Withdrawal
      </Button>
    </form>
  );
}
