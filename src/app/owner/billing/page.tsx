import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { formatStatusLabel, getPaymentStatusMeta } from "@/lib/status";
import { formatDate, formatUGX } from "@/lib/utils";
import { verifyPaymentRecordAction } from "@/modules/billing/actions";

export default async function OwnerBillingPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const { data: payments } = await admin
    .from("payment_records")
    .select("*, businesses(name)")
    .order("created_at", { ascending: false })
    .limit(100);

  const list = payments ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Financial Reports & Payment Verification"
        description="Executive reconciliation of submitted merchant payments and references."
      />

      <DataTable
        caption="Payment verification records"
        rows={list}
        rowKey={(p) => p.id}
        emptyTitle="No payments submitted"
        emptyDescription="Payment reconciliation records appear here."
        columns={[
          {
            key: "merchant",
            header: "Merchant",
            render: (p) => {
              const biz = (Array.isArray(p.businesses) ? p.businesses[0] : p.businesses) as { name?: string } | null;
              return <span className="font-medium text-[var(--text-primary)]">{biz?.name ?? "Merchant"}</span>;
            },
          },
          {
            key: "provider",
            header: "Provider & Ref",
            render: (p) => (
              <span className="text-xs text-[var(--text-secondary)]">
                {formatStatusLabel(p.provider)} ·{" "}
                <strong className="font-mono text-[var(--text-primary)]">{p.provider_reference}</strong>
              </span>
            ),
          },
          {
            key: "created",
            header: "Submitted",
            render: (p) => <span className="text-xs text-[var(--text-muted)]">{formatDate(p.created_at)}</span>,
          },
          {
            key: "amount",
            header: "Amount",
            align: "right",
            render: (p) => <span className="font-semibold tabular-nums">{formatUGX(p.amount_ugx)}</span>,
          },
          {
            key: "status",
            header: "Status / Action",
            align: "right",
            render: (p) => {
              const meta = getPaymentStatusMeta(p.status);
              return (
                <div className="flex items-center justify-end gap-2">
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                  {p.status === "pending" ? (
                    <ActionForm
                      action={async () => {
                        "use server";
                        return verifyPaymentRecordAction(p.id, "verified");
                      }}
                      successTitle="Payment verified"
                    >
                      <ActionSubmitButton size="sm">Verify</ActionSubmitButton>
                    </ActionForm>
                  ) : null}
                </div>
              );
            },
          },
        ]}
      />
    </div>
  );
}
