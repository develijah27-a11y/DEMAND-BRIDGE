import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { formatStatusLabel, getPaymentStatusMeta } from "@/lib/status";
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
      <PageHeader
        title="Transactions & Disputes"
        description="Verify merchant payment references (MTN MoMo, Airtel Money, Bank) and resolve open billing disputes."
      />

      {/* Open Lead Disputes */}
      <Card className={disputeList.length > 0 ? "border-amber-500/40" : ""}>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>Open Lead Disputes ({disputeList.length})</CardTitle>
          {disputeList.length > 0 ? <Badge tone="warning">Action Needed</Badge> : null}
        </CardHeader>
        <CardContent>
          {disputeList.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No open billing disputes.</p>
          ) : (
            <div className="space-y-3">
              {disputeList.map((d) => {
                const biz = Array.isArray(d.businesses) ? d.businesses[0] : d.businesses;
                const bizName = (biz as { name?: string } | null)?.name ?? "Merchant";
                return (
                  <div
                    key={d.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-[var(--border-subtle)] p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {bizName} · <span className="tabular-nums">{formatUGX(d.amount_ugx)}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">Reason: {d.dispute_reason}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <ActionForm
                        action={async () => {
                          "use server";
                          return resolveBillingDisputeAction({
                            billingRecordId: d.id,
                            decision: "approve_refund",
                          });
                        }}
                        successTitle="Refund approved"
                        confirmTitle="Approve lead refund?"
                        confirmMessage={`Refund ${formatUGX(d.amount_ugx)} to ${bizName}?`}
                        confirmLabel="Approve Refund"
                        confirmVariant="primary"
                      >
                        <ActionSubmitButton size="sm">Approve Refund</ActionSubmitButton>
                      </ActionForm>
                      <ActionForm
                        action={async () => {
                          "use server";
                          return resolveBillingDisputeAction({
                            billingRecordId: d.id,
                            decision: "reject",
                          });
                        }}
                        successTitle="Dispute rejected"
                        confirmTitle="Reject dispute?"
                        confirmMessage={`Reject the dispute raised by ${bizName} for ${formatUGX(d.amount_ugx)}?`}
                        confirmLabel="Reject Dispute"
                        confirmVariant="danger"
                      >
                        <ActionSubmitButton variant="outline" size="sm">
                          Reject Dispute
                        </ActionSubmitButton>
                      </ActionForm>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment References */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">
          Payment References ({paymentList.length})
        </h2>
        {paymentList.length === 0 ? (
          <EmptyState
            title="No payment references submitted"
            description="Merchant payment references (MoMo, Airtel Money, Bank) appear here for verification."
          />
        ) : (
          <div className="space-y-3">
            {paymentList.map((p) => {
              const biz = Array.isArray(p.businesses) ? p.businesses[0] : p.businesses;
              const statusMeta = getPaymentStatusMeta(p.status);
              return (
                <Card key={p.id}>
                  <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {(biz as { name?: string } | null)?.name ?? "Merchant"} ·{" "}
                        <span className="tabular-nums">{formatUGX(p.amount_ugx)}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        Provider: {formatStatusLabel(p.provider)} · Ref:{" "}
                        <strong className="font-mono text-[var(--text-primary)]">{p.provider_reference}</strong> ·{" "}
                        {formatDate(p.created_at)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      {p.status === "pending" ? (
                        <>
                          <ActionForm
                            action={async () => {
                              "use server";
                              return verifyPaymentRecordAction(p.id, "verified");
                            }}
                            successTitle="Payment verified"
                          >
                            <ActionSubmitButton size="sm">Verify</ActionSubmitButton>
                          </ActionForm>
                          <ActionForm
                            action={async () => {
                              "use server";
                              return verifyPaymentRecordAction(p.id, "failed");
                            }}
                            successTitle="Payment marked failed"
                            confirmTitle="Reject payment reference?"
                            confirmMessage={`Mark reference ${p.provider_reference} as failed?`}
                            confirmLabel="Reject"
                            confirmVariant="danger"
                          >
                            <ActionSubmitButton variant="outline" size="sm">
                              Reject
                            </ActionSubmitButton>
                          </ActionForm>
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
    </div>
  );
}
