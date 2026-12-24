import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDate } from "@/lib/utils";

export default async function MerchantMessagesPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data: biz } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_profile_id", auth.userId)
    .maybeSingle();

  const { data: convs } = biz
    ? await supabase
        .from("conversations")
        .select("id, last_message_at, purchase_requests(title)")
        .eq("business_id", biz.id)
        .order("created_at", { ascending: false })
    : { data: [] };

  const list = convs ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Customer Messages"
        description="Coordinate fulfillment directly with customers who selected your offer."
      />
      {list.length === 0 ? (
        <EmptyState
          title="No active customer conversations"
          description="Conversations unlock when a customer selects your quotation or grants contact consent."
        />
      ) : (
        <div className="space-y-3">
          {list.map((c) => {
            const req = Array.isArray(c.purchase_requests) ? c.purchase_requests[0] : c.purchase_requests;
            return (
              <Link key={c.id} href={`/app/business/messages/${c.id}`} className="block">
                <Card className="transition-colors hover:border-[#DC2626]/40">
                  <CardContent className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {(req as { title?: string } | null)?.title ?? "Customer Conversation"}
                    </p>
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
