import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";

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
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Notification Delivery Logs</h1>
      {list.length === 0 ? (
        <EmptyState title="No deliveries logged" description="In-app and email delivery statuses appear here." />
      ) : (
        <div className="space-y-2">
          {list.map((d) => (
            <Card key={d.id}>
              <CardContent className="flex items-center justify-between p-4 text-xs">
                <span>
                  Channel: <strong>{d.channel}</strong> · Provider: {d.provider ?? "—"}
                </span>
                <Badge tone={d.status === "sent" ? "success" : "warning"}>{d.status}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
