import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/modules/notifications/actions";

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
  const hasUnread = list.some((n) => !n.read_at);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Notifications</h1>
        {hasUnread ? (
          <form
            action={async () => {
              "use server";
              await markAllNotificationsReadAction();
            }}
          >
            <button
              type="submit"
              className="rounded-md border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              Mark all as read
            </button>
          </form>
        ) : null}
      </div>

      {list.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="New opportunities, offer selections, and verification updates appear here."
        />
      ) : (
        <div className="space-y-3">
          {list.map((n) => (
            <Card key={n.id} className={!n.read_at ? "border-emerald-700/40" : ""}>
              <CardContent className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{n.title}</p>
                    {!n.read_at ? <Badge tone="success">Unread</Badge> : null}
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">{formatDate(n.created_at)}</span>
                </div>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{n.body}</p>
                <div className="mt-3 flex items-center gap-3">
                  {n.action_url ? (
                    <Link
                      href={n.action_url}
                      className="text-xs font-medium text-[#14532D] hover:underline dark:text-emerald-400"
                    >
                      View details →
                    </Link>
                  ) : null}
                  {!n.read_at ? (
                    <form
                      action={async () => {
                        "use server";
                        await markNotificationReadAction(n.id);
                      }}
                    >
                      <button
                        type="submit"
                        className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        Mark as read
                      </button>
                    </form>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
