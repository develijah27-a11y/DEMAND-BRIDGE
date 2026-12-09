import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";

export default async function AdminRequestsPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("purchase_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Customer Requests</h1>
      {list.length === 0 ? (
        <EmptyState title="No requests yet" description="Submitted requests appear here." />
      ) : (
        <div className="space-y-2">
          {list.map((r) => (
            <Link key={r.id} href={`/admin/requests/${r.id}`} className="block">
              <Card className="hover:border-emerald-700/40">
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{r.title}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {r.request_type} · {formatDate(r.created_at)}
                    </p>
                  </div>
                  <Badge>{r.status}</Badge>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
