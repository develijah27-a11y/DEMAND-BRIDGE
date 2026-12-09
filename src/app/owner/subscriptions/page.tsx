import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { formatUGX } from "@/lib/utils";

export default async function OwnerSubscriptionsPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const { data: plans } = await admin
    .from("subscription_plans")
    .select("*")
    .order("sort_order", { ascending: true });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        Subscription Plans Configuration
      </h1>
      <div className="grid gap-4 sm:grid-cols-2">
        {(plans ?? []).map((p) => (
          <Card key={p.id}>
            <CardContent className="p-5">
              <p className="text-base font-semibold text-[var(--text-primary)]">{p.name}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">
                {formatUGX(p.monthly_price_ugx)} / mo
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Lead allowance: {p.monthly_lead_allowance} / month
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
