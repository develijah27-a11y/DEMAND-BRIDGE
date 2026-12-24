import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonVariants } from "@/components/ui/Button";
import { getQuotationStatusMeta } from "@/lib/status";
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
      <PageHeader
        title="Price Quotes"
        description="Send itemized price quotes after accepting a request. Once sent, customers compare your offer and choose a seller."
        actions={
          <Link href="/app/business/opportunities" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Incoming Requests
          </Link>
        }
      />

      {readyLeads.length > 0 ? (
        <Card className="border-[#DC2626]/35">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">
              Accepted Requests Ready for Your Price Quote
            </CardTitle>
            <Badge tone="gold">{readyLeads.length} pending</Badge>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {readyLeads.map((lead) => {
              const req = (Array.isArray(lead.purchase_requests)
                ? lead.purchase_requests[0]
                : lead.purchase_requests) as { title?: string; budget_max_ugx?: number | null } | null;
              return (
                <div
                  key={lead.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {req?.title ?? "Accepted Customer Request"}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      Customer budget: {formatUGX(req?.budget_max_ugx)}
                    </p>
                  </div>
                  <Link
                    href={`/app/business/quotations/new?leadId=${lead.id}`}
                    className={buttonVariants({ variant: "primary", size: "md" })}
                  >
                    Send Price Quote
                  </Link>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {list.length === 0 ? (
        <EmptyState
          title="No price quotes sent yet"
          description="To send a quote: open Incoming Requests, accept a matching request, then click Send Price Quote."
          action={
            <Link href="/app/business/opportunities" className={buttonVariants({ variant: "primary" })}>
              View Incoming Requests
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {list.map((q) => {
            const meta = getQuotationStatusMeta(q.status);
            return (
              <Card key={q.id}>
                <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{q.title}</p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      Valid until {formatDate(q.valid_until)} · Delivery: {q.delivery_timeline}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1">
                    <p className="text-base font-bold tabular-nums text-[var(--text-primary)]">
                      {formatUGX(q.total_ugx)}
                    </p>
                    <Badge tone={meta.tone}>
                      {q.status === "selected" ? "Customer Selected" : meta.label}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
