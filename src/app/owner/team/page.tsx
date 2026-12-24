import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatStatusLabel } from "@/lib/status";
import { formatDate } from "@/lib/utils";

export default async function OwnerTeamPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const { data: admins } = await admin
    .from("profiles")
    .select("*")
    .in("role", ["admin", "owner"])
    .order("created_at", { ascending: true });

  const list = admins ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Admin Team & Permissions"
        description="Privileged operator and owner accounts with platform governance access."
      />
      <DataTable
        caption="Admin and owner accounts"
        rows={list}
        rowKey={(u) => u.id}
        emptyTitle="No admin accounts found"
        emptyDescription="Owner and administrator profiles appear here."
        columns={[
          {
            key: "member",
            header: "Team Member",
            render: (u) => (
              <div>
                <p className="font-semibold text-[var(--text-primary)]">{u.full_name || u.email}</p>
                <p className="text-xs text-[var(--text-muted)]">{u.email}</p>
              </div>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (u) => (
              <Badge tone={u.is_active ? "success" : "danger"}>
                {u.is_active ? "Active" : "Deactivated"}
              </Badge>
            ),
          },
          {
            key: "joined",
            header: "Added",
            render: (u) => <span className="text-xs text-[var(--text-muted)]">{formatDate(u.created_at)}</span>,
          },
          {
            key: "role",
            header: "Role",
            align: "right",
            render: (u) => (
              <Badge tone={u.role === "owner" ? "gold" : "info"}>
                {formatStatusLabel(u.role)}
              </Badge>
            ),
          },
        ]}
      />
    </div>
  );
}
