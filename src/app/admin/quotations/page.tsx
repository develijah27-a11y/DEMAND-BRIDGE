import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatUGX } from "@/lib/utils";

export default async function AdminQuotationsPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("quotations")
    .select("id, title, total_ugx, status, businesses(name)")
    .order("created_at", { ascending: false })
    .limit(50);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Quotations</h1>
      {list.length === 0 ? (
        <EmptyState title="No quotations yet" description="Merchant quotations appear here." />
      ) : (
        <div className="space-y-2">
          {list.map((q) => {
            const biz = q.businesses as { name?: string } | null;
            return (
              <Card key={q.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{q.title}</p>
                    <p className="text-xs text-[var(--text-muted)]">{biz?.name}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold tabular-nums">{formatUGX(q.total_ugx)}</span>
                    <Badge>{q.status}</Badge>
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
