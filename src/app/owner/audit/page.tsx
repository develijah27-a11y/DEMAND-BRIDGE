import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterToolbar } from "@/components/ui/FilterToolbar";
import { formatStatusLabel } from "@/lib/status";
import { formatDate } from "@/lib/utils";

export default async function OwnerAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const [{ q, status }] = await Promise.all([
    searchParams,
    requireRole(["owner"]),
  ]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(120);

  const all = data ?? [];
  const query = (q ?? "").trim().toLowerCase();
  const statusFilter = status ?? "all";

  const filtered = all.filter((log) => {
    const matchesQuery =
      !query ||
      log.action.toLowerCase().includes(query) ||
      log.entity_type.toLowerCase().includes(query) ||
      (log.actor_role ?? "").toLowerCase().includes(query);
    if (!matchesQuery) return false;
    if (statusFilter === "sensitive") return Boolean(log.is_sensitive);
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Sensitive & Full Platform Audit"
        description="Complete security, financial, and operational audit trail visible only to Owners."
      />

      <FilterToolbar
        basePath="/owner/audit"
        initialQuery={q ?? ""}
        initialStatus={statusFilter}
        searchPlaceholder="Search action, entity, or role..."
        resultCount={filtered.length}
        statusOptions={[
          { value: "all", label: "All Events", count: all.length },
          { value: "sensitive", label: "Sensitive Only", count: all.filter((l) => l.is_sensitive).length },
        ]}
      />

      <DataTable
        caption="Platform audit log"
        rows={filtered}
        rowKey={(log) => log.id}
        emptyTitle={all.length === 0 ? "No audit logs yet" : "No matching audit records"}
        emptyDescription="All operational and sensitive actions appear here."
        columns={[
          {
            key: "action",
            header: "Action",
            render: (log) => (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[var(--text-primary)]">
                  {formatStatusLabel(log.action)}
                </span>
                {log.is_sensitive ? <Badge tone="danger">Sensitive</Badge> : null}
              </div>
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
            header: "Timestamp",
            align: "right",
            render: (log) => <span className="text-xs text-[var(--text-muted)]">{formatDate(log.created_at)}</span>,
          },
        ]}
      />
    </div>
  );
}
