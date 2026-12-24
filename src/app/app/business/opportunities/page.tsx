import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonVariants } from "@/components/ui/Button";
import { getUrgencyMeta } from "@/lib/status";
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
          "id, status, lead_fee_ugx, created_at, purchase_requests(title, description, budget_max_ugx, quantity, quantity_unit, deadline_date, urgency)"
        )
        .eq("business_id", biz.id)
        .eq("status", "new")
        .order("created_at", { ascending: false })
    : { data: [] };

  const list = opps ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Incoming Requests"
        description="New customer requests matched to your business. Accept a request to unlock full quoting, then submit your itemized price."
        actions={
          <Link href="/app/business/leads" className={buttonVariants({ variant: "outline", size: "sm" })}>
            View Sales Pipeline
          </Link>
        }
      />

      {list.length === 0 ? (
        <EmptyState
          title="No new incoming requests right now"
          description="Keep your products, services, and delivery districts up to date so matching customer requests arrive here."
          action={
            <Link href="/app/business/catalogue" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Update Products &amp; Services
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {list.map((opp) => {
            const req = (Array.isArray(opp.purchase_requests)
              ? opp.purchase_requests[0]
              : opp.purchase_requests) as {
              title?: string;
              description?: string;
              budget_max_ugx?: number | null;
              quantity?: number | null;
              quantity_unit?: string | null;
              deadline_date?: string | null;
              urgency?: string;
            } | null;
            const urgMeta = getUrgencyMeta(req?.urgency);

            return (
              <Card key={opp.id} className="transition-colors hover:border-[#DC2626]/40">
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="gold">New Request</Badge>
                      <Badge tone={urgMeta.tone}>Urgency: {urgMeta.label}</Badge>
                      <span className="text-xs text-[var(--text-muted)] tabular-nums">
                        Lead fee: {formatUGX(opp.lead_fee_ugx)}
                      </span>
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-[var(--text-primary)]">
                        {req?.title ?? "Customer Request"}
                      </h2>
                      {req?.description ? (
                        <p className="mt-1 line-clamp-2 text-sm text-[var(--text-secondary)]">
                          {req.description}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
                      <span>
                        Budget: <strong className="tabular-nums text-[var(--text-primary)]">{formatUGX(req?.budget_max_ugx)}</strong>
                      </span>
                      {req?.quantity ? (
                        <span>
                          Quantity: <strong className="text-[var(--text-primary)]">{req.quantity} {req.quantity_unit ?? "units"}</strong>
                        </span>
                      ) : null}
                      <span>
                        Deadline: <strong className="text-[var(--text-primary)]">{req?.deadline_date ? formatDate(req.deadline_date) : "Flexible"}</strong>
                      </span>
                    </div>
                  </div>
                  <Link
                    href={`/app/business/opportunities/${opp.id}`}
                    className={buttonVariants({ variant: "primary", size: "lg", className: "shrink-0" })}
                  >
                    Review &amp; Respond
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
