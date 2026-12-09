import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function MerchantQuotationsPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data: biz } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_profile_id", auth.userId)
    .maybeSingle();

  const { data: quotes } = biz
    ? await supabase
        .from("quotations")
        .select("*")
        .eq("business_id", biz.id)
        .order("created_at", { ascending: false })
    : { data: [] };

  const list = quotes ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Quotations</h1>
        <Link
          href="/app/business/leads"
          className="rounded-md border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
        >
          Select a Lead to Quote
        </Link>
      </div>

      {list.length === 0 ? (
        <EmptyState
          title="No quotations submitted"
          description="Accept an opportunity and build an itemized quotation to send to the customer."
        />
      ) : (
        <div className="space-y-3">
          {list.map((q) => (
            <Card key={q.id}>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{q.title}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Valid until {formatDate(q.valid_until)} · Delivery: {q.delivery_timeline}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                    {formatUGX(q.total_ugx)}
                  </p>
                  <Badge tone={q.status === "selected" ? "success" : "neutral"} className="mt-1">
                    {q.status}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
