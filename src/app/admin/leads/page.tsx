import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";

export default async function AdminLeadsPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("leads")
    .select("id, status, businesses(name), purchase_requests(title)")
    .order("created_at", { ascending: false })
    .limit(50);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Leads Overview</h1>
      {list.length === 0 ? (
        <EmptyState title="No leads yet" description="Delivered leads appear here." />
      ) : (
        <div className="space-y-2">
          {list.map((l) => {
            const biz = l.businesses as { name?: string } | null;
            const req = l.purchase_requests as { title?: string } | null;
            return (
              <Card key={l.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {req?.title} · {biz?.name}
                  </p>
                  <Badge>{l.status}</Badge>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
