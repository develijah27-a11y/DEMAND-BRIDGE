import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function MerchantOpportunitiesPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data: biz } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_profile_id", auth.userId)
    .maybeSingle();

  const { data: opps } = biz
    ? await supabase
        .from("leads")
        .select(
          "id, status, lead_fee_ugx, created_at, purchase_requests(title, description, budget_max_ugx, quantity, deadline_date, urgency)"
        )
        .eq("business_id", biz.id)
        .eq("status", "new")
        .order("created_at", { ascending: false })
    : { data: [] };

  const list = opps ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
          Customer Orders
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          New customer requests that match your business appear here. Tap{" "}
          <strong>View Order &amp; Respond</strong> to see full details and accept or decline.
        </p>
      </div>

      {list.length === 0 ? (
        <EmptyState
          title="No new customer orders right now"
          description="Keep your products, services, and delivery districts up to date so matching customer orders arrive here."
        />
      ) : (
        <div className="space-y-3">
          {list.map((opp) => {
            const req = opp.purchase_requests as {
              title?: string;
              description?: string;
              budget_max_ugx?: number | null;
              deadline_date?: string | null;
              urgency?: string;
            } | null;

            return (
              <Card key={opp.id} className="transition-colors hover:border-[#356AE6]/40">
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="gold">New Order</Badge>
                      <span className="text-xs text-[var(--text-muted)]">
                        Lead fee: {formatUGX(opp.lead_fee_ugx)}
                      </span>
                    </div>
                    <h2 className="mt-2 text-base font-semibold text-[var(--text-primary)]">
                      {req?.title ?? "Customer Request"}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-sm text-[var(--text-secondary)]">
                      {req?.description}
                    </p>
                    <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                      Budget: {formatUGX(req?.budget_max_ugx)} · Deadline:{" "}
                      {formatDate(req?.deadline_date)}
                    </p>
                  </div>
                  <Link
                    href={`/app/business/opportunities/${opp.id}`}
                    className="inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-[#356AE6] px-5 text-sm font-semibold text-white shadow-[0_6px_16px_-4px_rgba(53,106,230,0.45)] transition-colors hover:bg-[#2656C9] dark:bg-[#4B7FF0] dark:hover:bg-[#356AE6]"
                  >
                    View Order &amp; Respond
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
