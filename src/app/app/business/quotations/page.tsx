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

  const [{ data: quotes }, { data: acceptedLeads }] = biz
    ? await Promise.all([
        supabase
          .from("quotations")
          .select("*")
          .eq("business_id", biz.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("leads")
          .select("id, status, created_at, purchase_requests(title, budget_max_ugx)")
          .eq("business_id", biz.id)
          .in("status", ["accepted", "contacted"])
          .order("created_at", { ascending: false }),
      ])
    : [{ data: [] }, { data: [] }];

  const list = quotes ?? [];
  const readyLeads = acceptedLeads ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Price Quotes</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Send itemized price quotes to customers after you accept their order. Once sent, customers compare your offer and pick a winner.
        </p>
      </div>

      {readyLeads.length > 0 ? (
        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Accepted Orders Ready for Your Price Quote
            </h2>
            <div className="space-y-2.5">
              {readyLeads.map((lead) => {
                const req = (Array.isArray(lead.purchase_requests)
                  ? lead.purchase_requests[0]
                  : lead.purchase_requests) as { title?: string; budget_max_ugx?: number | null } | null;
                return (
                  <div
                    key={lead.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-[var(--border-subtle)] p-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {req?.title ?? "Accepted Customer Order"}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Customer budget: {formatUGX(req?.budget_max_ugx)}
                      </p>
                    </div>
                    <Link
                      href={`/app/business/quotations/new?leadId=${lead.id}`}
                      className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-[#DC2626] px-4 text-sm font-semibold text-white hover:bg-[#B91C1C] dark:bg-[#EF4444]"
                    >
                      Send Price Quote
                    </Link>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {list.length === 0 ? (
        <EmptyState
          title="No price quotes sent yet"
          description="To send a quote: open Customer Orders, accept a matching order, then click Send Price Quote."
          action={
            <Link
              href="/app/business/opportunities"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#DC2626] px-4 text-sm font-medium text-white hover:bg-[#B91C1C]"
            >
              View Customer Orders
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {list.map((q) => (
            <Card key={q.id}>
              <CardContent className="flex items-center justify-between gap-4 p-4">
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
                    {q.status === "selected" ? "Customer Selected" : q.status}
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
