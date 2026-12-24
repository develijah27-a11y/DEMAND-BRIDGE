import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatStatusLabel } from "@/lib/status";
import { formatDate } from "@/lib/utils";

export default async function AdminNotificationsPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("notification_deliveries")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Notification Delivery Logs"
        description="Monitor in-app and email notification dispatch status."
      />
      <DataTable
        caption="Notification deliveries"
        rows={list}
        rowKey={(d) => d.id}
        emptyTitle="No deliveries logged"
        emptyDescription="In-app and email delivery statuses appear here."
        columns={[
          {
            key: "channel",
            header: "Channel",
            render: (d) => <span className="font-medium">{formatStatusLabel(d.channel)}</span>,
          },
          {
            key: "provider",
            header: "Provider",
            render: (d) => <span className="text-xs text-[var(--text-secondary)]">{d.provider ?? "—"}</span>,
          },
          {
            key: "created",
            header: "Sent At",
            render: (d) => <span className="text-xs text-[var(--text-muted)]">{formatDate(d.created_at)}</span>,
          },
          {
            key: "status",
            header: "Status",
            align: "right",
            render: (d) => (
              <Badge tone={d.status === "sent" ? "success" : d.status === "failed" ? "danger" : "warning"}>
                {formatStatusLabel(d.status)}
              </Badge>
            ),
          },
        ]}
      />
    </div>
  );
}
