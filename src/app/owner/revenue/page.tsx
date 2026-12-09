import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function OwnerRevenuePage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("billing_records")
    .select("*, businesses(name)")
    .order("created_at", { ascending: false })
    .limit(50);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Platform Revenue Ledger</h1>
      {list.length === 0 ? (
        <EmptyState title="No billing records yet" description="Lead and subscription charges appear here." />
      ) : (
        <div className="space-y-2">
          {list.map((r) => {
            const biz = r.businesses as { name?: string } | null;
            return (
              <Card key={r.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {biz?.name ?? "Merchant"} · {r.description}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {r.charge_type} · {formatDate(r.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold tabular-nums">{formatUGX(r.amount_ugx)}</span>
                    <Badge tone={r.status === "paid" ? "success" : "warning"}>{r.status}</Badge>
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
