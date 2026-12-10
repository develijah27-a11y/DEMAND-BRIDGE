import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatUGX } from "@/lib/utils";
import { resolveBillingDisputeAction, verifyPaymentRecordAction } from "@/modules/billing/actions";

export default async function AdminRevenuePage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();

  const [{ data: payments }, { data: disputes }] = await Promise.all([
    admin.from("payment_records").select("*, businesses(name)").order("created_at", { ascending: false }),
    admin
      .from("billing_records")
      .select("*, businesses(name)")
      .eq("dispute_status", "open")
      .order("created_at", { ascending: false }),
  ]);

  const paymentList = payments ?? [];
  const disputeList = disputes ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        Payment Reconciliation &amp; Lead Disputes
      </h1>

      {/* Open Lead Disputes */}
      <Card>
        <CardHeader>
          <CardTitle>Open Lead Disputes ({disputeList.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {disputeList.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No open billing disputes.</p>
          ) : (
            <div className="space-y-3">
              {disputeList.map((d) => {
                const biz = Array.isArray(d.businesses) ? d.businesses[0] : d.businesses;
                return (
                  <div
                    key={d.id}
                    className="flex flex-col justify-between gap-3 rounded-md border border-[var(--border-subtle)] p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {(biz as { name?: string } | null)?.name ?? "Merchant"} · {formatUGX(d.amount_ugx)}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">Reason: {d.dispute_reason}</p>
                    </div>
                    <div className="flex gap-2">
                      <form
                        action={async () => {
                          "use server";
                          await resolveBillingDisputeAction({
                            billingRecordId: d.id,
                            decision: "approve_refund",
                          });
                        }}
                      >
                        <button
                          type="submit"
                          className="rounded bg-[#14532D] px-3 py-1.5 text-xs font-medium text-white dark:bg-emerald-600"
                        >
                          Approve Refund
                        </button>
                      </form>
                      <form
                        action={async () => {
                          "use server";
                          await resolveBillingDisputeAction({
                            billingRecordId: d.id,
                            decision: "reject",
                          });
                        }}
                      >
                        <button
                          type="submit"
                          className="rounded border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700"
                        >
                          Reject Dispute
                        </button>
                      </form>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment References */}
      {paymentList.length === 0 ? (
        <EmptyState
          title="No payment references submitted"
          description="Merchant payment references (MoMo, Airtel Money, Bank) appear here for verification."
        />
      ) : (
        <div className="space-y-3">
          {paymentList.map((p) => {
            const biz = Array.isArray(p.businesses) ? p.businesses[0] : p.businesses;
            return (
              <Card key={p.id}>
                <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {(biz as { name?: string } | null)?.name ?? "Merchant"} · {formatUGX(p.amount_ugx)}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Provider: {p.provider} · Ref: <strong>{p.provider_reference}</strong> ·{" "}
                      {formatDate(p.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={p.status === "verified" ? "success" : p.status === "failed" ? "danger" : "warning"}>
                      {p.status}
                    </Badge>
                    {p.status === "pending" ? (
                      <>
                        <form
                          action={async () => {
                            "use server";
                            await verifyPaymentRecordAction(p.id, "verified");
                          }}
                        >
                          <button
                            type="submit"
                            className="rounded bg-[#14532D] px-2.5 py-1 text-xs font-medium text-white dark:bg-emerald-600"
                          >
                            Verify
                          </button>
                        </form>
                        <form
                          action={async () => {
                            "use server";
                            await verifyPaymentRecordAction(p.id, "failed");
                          }}
                        >
                          <button
                            type="submit"
                            className="rounded border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700"
                          >
                            Reject
                          </button>
                        </form>
                      </>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
