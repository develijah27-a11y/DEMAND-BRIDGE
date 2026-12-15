"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { requestCustomerTopupAction } from "@/modules/wallets/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FieldLabel, Input, Select } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";

export function TopupForm() {
  const router = useRouter();
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [provider, setProvider] = useState<"mtn_momo" | "airtel_money" | "bank_transfer">("mtn_momo");
  const [reference, setReference] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      const res = await requestCustomerTopupAction({
        amountUgx: Number(amount),
        provider,
        providerReference: reference,
      });
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error });
        toast.error("Top-up failed", res.error);
        return;
      }
      const msg = "Top-up submitted! An admin will verify your reference and credit your wallet.";
      setFeedback({ type: "success", text: msg });
      toast.success("Top-up submitted", "Your wallet will be credited once verified.");
      setAmount("");
      setReference("");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not submit top-up.";
      setFeedback({ type: "error", text: msg });
      toast.error("Top-up failed", msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {feedback ? <Alert variant={feedback.type}>{feedback.text}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <FieldLabel htmlFor="topup-amount">Amount (UGX)</FieldLabel>
          <Input
            id="topup-amount"
            type="number"
            min="1000"
            required
            placeholder="e.g. 50000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="topup-provider">Payment Method</FieldLabel>
          <Select
            id="topup-provider"
            value={provider}
            onChange={(e) =>
              setProvider(e.target.value as "mtn_momo" | "airtel_money" | "bank_transfer")
            }
          >
            <option value="mtn_momo">MTN MoMo</option>
            <option value="airtel_money">Airtel Money</option>
            <option value="bank_transfer">Bank Transfer</option>
          </Select>
        </div>
        <div>
          <FieldLabel htmlFor="topup-ref">Transaction Reference</FieldLabel>
          <Input
            id="topup-ref"
            required
            placeholder="e.g. MP260412.1234"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>
      </div>
      <Button type="submit" loading={loading}>
        Submit Wallet Top-Up
      </Button>
    </form>
  );
}
