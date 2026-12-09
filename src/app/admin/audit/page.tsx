import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";

export default async function AdminAuditPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("audit_logs")
    .select("*")
    .eq("is_sensitive", false)
    .order("created_at", { ascending: false })
    .limit(50);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Operational Audit Logs</h1>
      {list.length === 0 ? (
        <EmptyState title="No audit logs yet" description="Administrative actions are logged here." />
      ) : (
        <div className="space-y-2">
          {list.map((log) => (
            <Card key={log.id}>
              <CardContent className="flex items-center justify-between p-4 text-xs">
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">{log.action}</span>
                  <span className="ml-2 text-[var(--text-muted)]">
                    {log.entity_type} · {log.actor_role ?? "system"}
                  </span>
                </div>
                <span className="text-[var(--text-muted)]">{formatDate(log.created_at)}</span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
