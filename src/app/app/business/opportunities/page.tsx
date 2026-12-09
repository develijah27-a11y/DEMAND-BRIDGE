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
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Opportunity Inbox</h1>

      {list.length === 0 ? (
        <EmptyState
          title="No new opportunities right now"
          description="Keep your categories, capabilities, and service areas up to date to receive matching customer demand."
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
              <Link key={opp.id} href={`/app/business/opportunities/${opp.id}`} className="block">
                <Card className="hover:border-emerald-700/40">
                  <CardContent className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge tone="gold">New Opportunity</Badge>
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
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Budget: {formatUGX(req?.budget_max_ugx)} · Deadline:{" "}
                        {formatDate(req?.deadline_date)}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      Review →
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
