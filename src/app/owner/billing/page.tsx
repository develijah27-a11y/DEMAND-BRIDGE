import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatUGX } from "@/lib/utils";
import { verifyPaymentRecordAction } from "@/modules/billing/actions";

export default async function OwnerBillingPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const { data: payments } = await admin
    .from("payment_records")
    .select("*, businesses(name)")
    .order("created_at", { ascending: false })
    .limit(50);

  const list = payments ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        Billing &amp; Payment Verification
      </h1>
      {list.length === 0 ? (
        <EmptyState title="No payments submitted" description="Payment reconciliation records appear here." />
      ) : (
        <div className="space-y-2">
          {list.map((p) => {
            const biz = p.businesses as { name?: string } | null;
            return (
              <Card key={p.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-sm font-semibold">{biz?.name} · {formatUGX(p.amount_ugx)}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {p.provider} · Ref: {p.provider_reference}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{p.status}</Badge>
                    {p.status === "pending" ? (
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
