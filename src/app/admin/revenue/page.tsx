import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatUGX } from "@/lib/utils";
import { verifyPaymentRecordAction } from "@/modules/billing/actions";

export default async function AdminRevenuePage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();

  const { data: payments } = await admin
    .from("payment_records")
    .select("*, businesses(name)")
    .order("created_at", { ascending: false });

  const list = payments ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        Payment Reconciliation
      </h1>

      {list.length === 0 ? (
        <EmptyState
          title="No payment references submitted"
          description="Merchant payment references (MoMo, Airtel Money, Bank) appear here for verification."
        />
      ) : (
        <div className="space-y-3">
          {list.map((p) => {
            const biz = p.businesses as { name?: string } | null;
            return (
              <Card key={p.id}>
                <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {biz?.name ?? "Merchant"} · {formatUGX(p.amount_ugx)}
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
