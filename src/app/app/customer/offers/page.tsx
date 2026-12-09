import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatUGX, formatDate } from "@/lib/utils";

export default async function CustomerOffersPage() {
  const auth = await requireRole(["customer"]);
  const supabase = await createClient();

  const { data: quotes } = await supabase
    .from("quotations")
    .select("id, request_id, title, total_ugx, status, valid_until, businesses(name)")
    .order("created_at", { ascending: false });

  const list = quotes ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Offers Received</h1>
      {list.length === 0 ? (
        <EmptyState
          title="No offers yet"
          description="Submit a request to receive itemized quotations from matched businesses."
        />
      ) : (
        <div className="space-y-3">
          {list.map((q) => {
            const biz = q.businesses as { name?: string } | null;
            return (
              <Link key={q.id} href={`/app/customer/offers/${q.id}`} className="block">
                <Card className="hover:border-emerald-700/40">
                  <CardContent className="flex items-center justify-between p-5">
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">{q.title}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {biz?.name ?? "Merchant"} · Valid until {formatDate(q.valid_until)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatUGX(q.total_ugx)}
                      </p>
                      <Badge className="mt-1">{q.status}</Badge>
                    </div>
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
