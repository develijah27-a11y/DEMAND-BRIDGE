import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatUGX } from "@/lib/utils";

export default async function MerchantSubscriptionPage() {
  await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data: plans } = await supabase
    .from("subscription_plans")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Plan & Limits"
        description="Compare available merchant plans and monthly lead allowances."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {(plans ?? []).map((plan) => (
          <Card key={plan.id} className={plan.code === "growth" ? "border-[#DC2626]/40" : ""}>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle>{plan.name}</CardTitle>
              <Badge tone={plan.code === "growth" ? "gold" : "neutral"}>{plan.code}</Badge>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <p className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {formatUGX(plan.monthly_price_ugx)}
                <span className="text-xs font-normal text-[var(--text-muted)]"> / month</span>
              </p>
              <p className="text-[var(--text-secondary)]">{plan.description}</p>
              <p className="border-t border-[var(--border-subtle)] pt-2.5 text-xs text-[var(--text-muted)]">
                Monthly lead allowance:{" "}
                <strong className="tabular-nums text-[var(--text-primary)]">
                  {plan.monthly_lead_allowance}
                </strong>
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
