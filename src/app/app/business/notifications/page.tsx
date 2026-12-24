import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { formatDate } from "@/lib/utils";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/modules/notifications/actions";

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
      <PageHeader
        title="Notifications"
        description="Incoming requests, offer selections, payouts, and verification updates."
        actions={
          hasUnread ? (
            <ActionForm
              action={async () => {
                "use server";
                return markAllNotificationsReadAction();
              }}
              successTitle="All notifications marked read"
            >
              <ActionSubmitButton variant="outline" size="sm">
                Mark all as read
              </ActionSubmitButton>
            </ActionForm>
          ) : undefined
        }
      />

      {list.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="New opportunities, offer selections, and verification updates appear here."
        />
      ) : (
        <div className="space-y-3">
          {list.map((n) => (
            <Card key={n.id} className={!n.read_at ? "border-[#DC2626]/40" : ""}>
              <CardContent className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{n.title}</p>
                    {!n.read_at ? <Badge tone="danger">Unread</Badge> : null}
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">{formatDate(n.created_at)}</span>
                </div>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{n.body}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {n.action_url ? (
                    <Link
                      href={n.action_url}
                      className="text-xs font-medium text-[#DC2626] hover:underline dark:text-[#F87171]"
                    >
                      View details →
                    </Link>
                  ) : null}
                  {!n.read_at ? (
                    <ActionForm
                      action={async () => {
                        "use server";
                        return markNotificationReadAction(n.id);
                      }}
                      successTitle="Marked as read"
                    >
                      <ActionSubmitButton variant="ghost" size="sm" className="h-7 px-2 text-xs">
                        Mark as read
                      </ActionSubmitButton>
                    </ActionForm>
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
