"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { respondToLeadAction } from "@/modules/leads/actions";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { useToast } from "@/components/ui/Toast";

export function OpportunityRespondButtons({ leadId }: { leadId: string }) {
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
        toast.success("Order accepted!", "Enter your price quote for the customer.");
        router.push(`/app/business/quotations/new?leadId=${leadId}`);
      } else {
        toast.info("Order declined", "Returned to Customer Orders.");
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
    <div className="space-y-3 pt-2">
      {error ? <Alert variant="error">{error}</Alert> : null}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          loading={loading === "accept"}
          disabled={loading !== null}
          onClick={() => handleDecision("accept")}
          className="h-11 px-5 text-sm font-semibold"
        >
          <CheckCircle2 className="h-4 w-4" />
          Accept Order &amp; Send Price Quote
        </Button>
        <Button
          type="button"
          variant="outline"
          loading={loading === "decline"}
          disabled={loading !== null}
          onClick={() => handleDecision("decline")}
          className="h-11 px-5 text-sm font-medium"
        >
          <XCircle className="h-4 w-4" />
          Decline Order
        </Button>
      </div>
    </div>
  );
}
