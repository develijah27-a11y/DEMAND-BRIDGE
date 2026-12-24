import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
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
      <PageHeader
        title="Subscriptions & Plans"
        description="Commercial pricing tiers and monthly lead allowances available to merchants."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {(plans ?? []).map((p) => (
          <Card key={p.id} className={p.is_active ? "" : "opacity-70"}>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle>{p.name}</CardTitle>
              <Badge tone={p.is_active ? "success" : "neutral"}>
                {p.is_active ? "Active" : "Inactive"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <p className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {formatUGX(p.monthly_price_ugx)}
                <span className="text-xs font-normal text-[var(--text-muted)]"> / month</span>
              </p>
              {p.description ? (
                <p className="text-sm text-[var(--text-secondary)]">{p.description}</p>
              ) : null}
              <p className="border-t border-[var(--border-subtle)] pt-2.5 text-xs text-[var(--text-muted)]">
                Lead allowance:{" "}
                <strong className="tabular-nums text-[var(--text-primary)]">
                  {p.monthly_lead_allowance}
                </strong>{" "}
                / month · Code: <span className="font-mono">{p.code}</span>
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
