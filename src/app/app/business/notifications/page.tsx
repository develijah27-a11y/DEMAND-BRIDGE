import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";

export default async function MerchantNotificationsPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", auth.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Notifications</h1>
      {list.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="New opportunities, offer selections, and verification updates appear here."
        />
      ) : (
        <div className="space-y-3">
          {list.map((n) => (
            <Card key={n.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{n.title}</p>
                  <span className="text-xs text-[var(--text-muted)]">{formatDate(n.created_at)}</span>
                </div>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{n.body}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
