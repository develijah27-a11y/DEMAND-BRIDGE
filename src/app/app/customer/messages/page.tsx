import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";

export default async function CustomerMessagesPage() {
  const auth = await requireRole(["customer"]);
  const supabase = await createClient();

  const { data: conversations } = await supabase
    .from("conversations")
    .select("id, last_message_at, businesses(name), purchase_requests(title)")
    .eq("customer_id", auth.userId)
    .order("created_at", { ascending: false });

  const list = conversations ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Messages</h1>
      {list.length === 0 ? (
        <EmptyState
          title="No conversations yet"
          description="Conversations open automatically once you select a merchant offer or share contact consent."
        />
      ) : (
        <div className="space-y-3">
          {list.map((c) => {
            const biz = c.businesses as { name?: string } | null;
            const req = c.purchase_requests as { title?: string } | null;
            return (
              <Card key={c.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {biz?.name ?? "Merchant"}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Request: {req?.title ?? "—"}
                    </p>
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">
                    {formatDate(c.last_message_at)}
                  </span>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
