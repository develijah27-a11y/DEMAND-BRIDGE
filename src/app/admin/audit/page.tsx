import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatStatusLabel } from "@/lib/status";
import { formatDate } from "@/lib/utils";

export default async function AdminAuditPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("audit_logs")
    .select("*")
    .eq("is_sensitive", false)
    .order("created_at", { ascending: false })
    .limit(75);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Operational Audit Logs"
        description="Chronological log of non-sensitive administrative actions."
      />
      <DataTable
        caption="Operational audit logs"
        rows={list}
        rowKey={(log) => log.id}
        emptyTitle="No audit logs yet"
        emptyDescription="Administrative actions are logged here."
        columns={[
          {
            key: "action",
            header: "Action",
            render: (log) => (
              <span className="font-semibold text-[var(--text-primary)]">
                {formatStatusLabel(log.action)}
              </span>
            ),
          },
          {
            key: "entity",
            header: "Entity",
            render: (log) => (
              <span className="text-xs text-[var(--text-secondary)]">
                {formatStatusLabel(log.entity_type)}
              </span>
            ),
          },
          {
            key: "actor",
            header: "Actor Role",
            render: (log) => (
              <span className="text-xs text-[var(--text-muted)]">
                {formatStatusLabel(log.actor_role ?? "system")}
              </span>
            ),
          },
          {
            key: "created",
            header: "Date",
            align: "right",
            render: (log) => <span className="text-xs text-[var(--text-muted)]">{formatDate(log.created_at)}</span>,
          },
        ]}
      />
    </div>
  );
}
