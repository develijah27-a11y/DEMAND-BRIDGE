"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { confirmOfferPurchaseAction } from "@/modules/requests/actions";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { useToast } from "@/components/ui/Toast";

export function ConfirmPurchaseButton({ quotationId }: { quotationId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    setLoading(true);
    setError(null);
    try {
      const res = await confirmOfferPurchaseAction(quotationId);
      if (!res.ok) {
        setError(res.error);
        toast.error("Could not confirm purchase", res.error);
        return;
      }
      toast.success("Purchase confirmed!", "The seller has been notified and your order is confirmed.");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to confirm purchase.";
      setError(msg);
      toast.error("Confirmation failed", msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      {error ? <Alert variant="error">{error}</Alert> : null}
      <Button
        type="button"
        loading={loading}
        onClick={handleConfirm}
        className="h-12 w-full bg-emerald-600 text-base font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
      >
        <CheckCircle2 className="h-5 w-5" />
        Confirm Purchase &amp; Choose This Seller
      </Button>
    </div>
  );
}
