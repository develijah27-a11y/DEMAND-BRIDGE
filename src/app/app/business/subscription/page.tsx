import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { formatUGX } from "@/lib/utils";

export default async function MerchantSubscriptionPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data: plans } = await supabase
    .from("subscription_plans")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Subscription Plans</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        {(plans ?? []).map((plan) => (
          <Card key={plan.id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{plan.name}</CardTitle>
              <Badge>{plan.code}</Badge>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="text-xl font-semibold tabular-nums text-[var(--text-primary)]">
                {formatUGX(plan.monthly_price_ugx)} / month
              </p>
              <p className="text-[var(--text-secondary)]">{plan.description}</p>
              <p className="text-xs text-[var(--text-muted)]">
                Monthly lead allowance: {plan.monthly_lead_allowance}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
