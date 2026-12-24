import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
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
      <PageHeader
        title="Messages"
        description="Coordinate directly with verified sellers after selecting an offer."
      />
      {list.length === 0 ? (
        <EmptyState
          title="No conversations yet"
          description="Conversations open automatically once you select a merchant offer or share contact consent."
        />
      ) : (
        <div className="space-y-3">
          {list.map((c) => {
            const biz = Array.isArray(c.businesses) ? c.businesses[0] : c.businesses;
            const req = Array.isArray(c.purchase_requests) ? c.purchase_requests[0] : c.purchase_requests;
            return (
              <Link key={c.id} href={`/app/customer/messages/${c.id}`} className="block">
                <Card className="transition-colors hover:border-[#DC2626]/40">
                  <CardContent className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {(biz as { name?: string } | null)?.name ?? "Merchant"}
                      </p>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        Request: {(req as { title?: string } | null)?.title ?? "—"}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                      Open chat · {formatDate(c.last_message_at)}
                    </span>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
