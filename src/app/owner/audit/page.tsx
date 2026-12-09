import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";

export default async function OwnerAuditPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        Sensitive &amp; Full Platform Audit
      </h1>
      {list.length === 0 ? (
        <EmptyState title="No audit logs yet" description="All operational and sensitive actions appear here." />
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
                <div className="flex items-center gap-2">
                  {log.is_sensitive ? <Badge tone="danger">Sensitive</Badge> : null}
                  <span className="text-[var(--text-muted)]">{formatDate(log.created_at)}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
