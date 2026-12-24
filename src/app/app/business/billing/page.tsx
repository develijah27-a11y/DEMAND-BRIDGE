import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { Input } from "@/components/ui/Input";
import { formatStatusLabel, getPaymentStatusMeta } from "@/lib/status";
import { formatDate, formatUGX } from "@/lib/utils";
import { disputeBillingRecordAction, submitPaymentReferenceAction } from "@/modules/billing/actions";

export default async function MerchantBillingPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data: biz } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_profile_id", auth.userId)
    .maybeSingle();

  const { data: records } = biz
    ? await supabase
        .from("billing_records")
        .select("*")
        .eq("business_id", biz.id)
        .order("created_at", { ascending: false })
    : { data: [] };

  const list = records ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Billing & Payments"
        description="View qualified lead charges and subscription invoices, submit payment references, or raise disputes."
      />

      {list.length === 0 ? (
        <EmptyState
          title="No billing records yet"
          description="Qualified lead charges and subscription invoices appear here with full reconciliation and dispute controls."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Invoices &amp; Lead Charges</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)]">
            {list.map((rec) => {
              const statusMeta = getPaymentStatusMeta(rec.status);
              return (
                <div key={rec.id} className="space-y-3 py-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">{rec.description}</p>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {formatStatusLabel(rec.charge_type)} · {formatDate(rec.created_at)}
                        {rec.dispute_status && rec.dispute_status !== "none"
                          ? ` · Dispute: ${formatStatusLabel(rec.dispute_status)}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatUGX(rec.amount_ugx)}
                      </span>
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      {rec.status === "pending" && biz ? (
                        <ActionForm
                          action={async (formData: FormData) => {
                            "use server";
                            const ref = String(formData.get("provider_reference") || "");
                            return submitPaymentReferenceAction({
                              billingRecordId: rec.id,
                              businessId: biz.id,
                              amountUgx: rec.amount_ugx,
                              provider: "mtn_momo",
                              providerReference: ref,
                            });
                          }}
                          successTitle="Payment reference submitted"
                          successDescription="An admin will verify your transaction reference shortly."
                          resetOnSuccess
                          className="flex items-center gap-1.5"
                        >
                          <Input
                            name="provider_reference"
                            required
                            placeholder="MoMo Ref"
                            className="h-8 w-32 text-xs"
                          />
                          <ActionSubmitButton size="sm">Submit</ActionSubmitButton>
                        </ActionForm>
                      ) : null}
                    </div>
                  </div>

                  {rec.charge_type === "lead_charge" &&
                  (rec.dispute_status === "none" || !rec.dispute_status) &&
                  rec.status !== "refunded" ? (
                    <details className="text-xs text-[var(--text-muted)]">
                      <summary className="cursor-pointer font-medium hover:text-[var(--text-primary)]">
                        Dispute invalid or duplicate lead
                      </summary>
                      <ActionForm
                        action={async (formData: FormData) => {
                          "use server";
                          return disputeBillingRecordAction({
                            billingRecordId: rec.id,
                            reason: String(formData.get("reason") || ""),
                          });
                        }}
                        successTitle="Dispute submitted"
                        successDescription="Our team will review this charge and respond."
                        resetOnSuccess
                        className="mt-2 flex flex-col gap-2 sm:flex-row"
                      >
                        <Input
                          name="reason"
                          required
                          placeholder="Explain why this lead is invalid or duplicate..."
                          className="h-8 flex-1 text-xs"
                        />
                        <ActionSubmitButton variant="outline" size="sm">
                          Submit Dispute
                        </ActionSubmitButton>
                      </ActionForm>
                    </details>
                  ) : null}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
