import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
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
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Billing Ledger</h1>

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
            {list.map((rec) => (
              <div key={rec.id} className="space-y-3 py-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">{rec.description}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {rec.charge_type.replace(/_/g, " ")} · {formatDate(rec.created_at)}
                      {rec.dispute_status && rec.dispute_status !== "none"
                        ? ` · Dispute: ${rec.dispute_status}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatUGX(rec.amount_ugx)}
                    </span>
                    <Badge
                      tone={
                        rec.status === "paid"
                          ? "success"
                          : rec.status === "refunded"
                            ? "info"
                            : rec.status === "disputed"
                              ? "danger"
                              : "warning"
                      }
                    >
                      {rec.status}
                    </Badge>
                    {rec.status === "pending" && biz ? (
                      <form
                        action={async (formData: FormData) => {
                          "use server";
                          const ref = String(formData.get("provider_reference") || "");
                          await submitPaymentReferenceAction({
                            billingRecordId: rec.id,
                            businessId: biz.id,
                            amountUgx: rec.amount_ugx,
                            provider: "mtn_momo",
                            providerReference: ref,
                          });
                        }}
                        className="flex gap-1.5"
                      >
                        <input
                          name="provider_reference"
                          required
                          placeholder="MoMo Ref"
                          className="h-8 w-28 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
                        />
                        <button
                          type="submit"
                          className="h-8 rounded bg-[#14532D] px-2.5 text-xs font-medium text-white dark:bg-emerald-600"
                        >
                          Submit
                        </button>
                      </form>
                    ) : null}
                  </div>
                </div>

                {rec.charge_type === "lead_charge" &&
                (rec.dispute_status === "none" || !rec.dispute_status) &&
                rec.status !== "refunded" ? (
                  <details className="text-xs text-[var(--text-muted)]">
                    <summary className="cursor-pointer hover:text-[var(--text-primary)]">
                      Dispute invalid or duplicate lead
                    </summary>
                    <form
                      action={async (formData: FormData) => {
                        "use server";
                        await disputeBillingRecordAction({
                          billingRecordId: rec.id,
                          reason: String(formData.get("reason") || ""),
                        });
                      }}
                      className="mt-2 flex gap-2"
                    >
                      <input
                        name="reason"
                        required
                        placeholder="Explain why this lead is invalid or duplicate..."
                        className="h-8 flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs"
                      />
                      <button
                        type="submit"
                        className="h-8 rounded border border-red-300 px-3 text-xs font-medium text-red-700"
                      >
                        Submit Dispute
                      </button>
                    </form>
                  </details>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
