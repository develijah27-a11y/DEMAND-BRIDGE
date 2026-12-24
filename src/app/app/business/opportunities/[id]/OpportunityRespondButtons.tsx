"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { respondToLeadAction } from "@/modules/leads/actions";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { useToast } from "@/components/ui/Toast";
import { formatUGX } from "@/lib/utils";

export function OpportunityRespondButtons({
  leadId,
  leadFeeUgx,
}: {
  leadId: string;
  leadFeeUgx?: number | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState<"accept" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDecision(decision: "accept" | "decline") {
    setLoading(decision);
    setError(null);
    try {
      const res = await respondToLeadAction(leadId, decision);
      if (!res.ok) {
        setError(res.error);
        toast.error("Action failed", res.error);
        return;
      }

      if (decision === "accept") {
        toast.success("Request accepted!", "Enter your price quote for the customer.");
        router.push(`/app/business/quotations/new?leadId=${leadId}`);
      } else {
        toast.info("Request declined", "Returned to Incoming Requests.");
        router.push("/app/business/opportunities");
      }
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not process your response.";
      setError(msg);
      toast.error("Action failed", msg);
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-[var(--text-secondary)]">
        Accepting unlocks the price quote builder so you can send an itemized offer.
        {leadFeeUgx && leadFeeUgx > 0
          ? ` Applicable lead fee: ${formatUGX(leadFeeUgx)} (unless covered by your plan allowance).`
          : ""}
      </p>
      {error ? <Alert variant="error">{error}</Alert> : null}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          size="lg"
          loading={loading === "accept"}
          disabled={loading !== null}
          onClick={() => handleDecision("accept")}
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          Accept &amp; Send Price Quote
        </Button>
        <Button
          type="button"
          variant="outline"
          size="lg"
          loading={loading === "decline"}
          disabled={loading !== null}
          onClick={() => handleDecision("decline")}
        >
          <XCircle className="h-4 w-4" aria-hidden="true" />
          Decline Request
        </Button>
      </div>
    </div>
  );
}
