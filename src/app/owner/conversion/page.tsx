import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatUGX } from "@/lib/utils";

export default async function OwnerConversionPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();

  const [{ data: requests }, { data: leads }, { count: quotes }, { count: sales }] =
    await Promise.all([
      admin
        .from("purchase_requests")
        .select("id, status, budget_max_ugx, categories:category_id(name), locations(name)"),
      admin.from("leads").select("id, status"),
      admin.from("quotations").select("id", { count: "exact", head: true }),
      admin
        .from("transaction_outcomes")
        .select("id", { count: "exact", head: true })
        .eq("status", "confirmed_sale"),
    ]);

  const reqList = requests ?? [];
  const leadList = leads ?? [];

  const unfulfilledCount = reqList.filter((r) => r.status === "no_available_suppliers").length;
  const budgets = reqList
    .map((r) => r.budget_max_ugx)
    .filter((b): b is number => typeof b === "number" && b > 0);
  const avgBudget =
    budgets.length > 0 ? Math.round(budgets.reduce((a, b) => a + b, 0) / budgets.length) : null;

  const respondedLeads = leadList.filter((l) => l.status !== "new").length;
  const responseRate =
    leadList.length > 0 ? `${Math.round((respondedLeads / leadList.length) * 100)}%` : "0%";

  const byCategory = reqList.reduce<Record<string, number>>((acc, r) => {
    const cat = Array.isArray(r.categories) ? r.categories[0] : r.categories;
    const name = (cat as { name?: string } | null)?.name ?? "Uncategorized";
    acc[name] = (acc[name] ?? 0) + 1;
    return acc;
  }, {});

  const byDistrict = reqList.reduce<Record<string, number>>((acc, r) => {
    const loc = Array.isArray(r.locations) ? r.locations[0] : r.locations;
    const name = (loc as { name?: string } | null)?.name ?? "Unknown";
    acc[name] = (acc[name] ?? 0) + 1;
    return acc;
  }, {});

  const topCategories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const topDistricts = Object.entries(byDistrict).sort((a, b) => b[1] - a[1]).slice(0, 6);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
          Conversion Funnel &amp; Demand Intelligence
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Derived strictly from genuine platform requests, leads, and outcomes.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Requests", value: reqList.length },
          { label: "Unfulfilled", value: unfulfilledCount },
          { label: "Leads Delivered", value: leadList.length },
          { label: "Response Rate", value: responseRate },
          { label: "Quotations", value: quotes ?? 0 },
          { label: "Confirmed Sales", value: sales ?? 0 },
        ].map((step) => (
          <Card key={step.label}>
            <CardContent className="p-4">
              <p className="text-xs text-[var(--text-muted)]">{step.label}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{step.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="flex items-center justify-between p-5">
          <span className="text-sm font-medium text-[var(--text-secondary)]">
            Average Stated Customer Max Budget
          </span>
          <span className="text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {avgBudget !== null ? formatUGX(avgBudget) : "No budget data yet"}
          </span>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Demand by Category</CardTitle>
          </CardHeader>
          <CardContent>
            {topCategories.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No requests recorded yet.</p>
            ) : (
              <div className="space-y-2 text-sm">
                {topCategories.map(([name, count]) => (
                  <div key={name} className="flex justify-between border-b border-[var(--border-subtle)] py-1.5">
                    <span>{name}</span>
                    <span className="font-semibold tabular-nums">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Demand by District</CardTitle>
          </CardHeader>
          <CardContent>
            {topDistricts.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No requests recorded yet.</p>
            ) : (
              <div className="space-y-2 text-sm">
                {topDistricts.map(([name, count]) => (
                  <div key={name} className="flex justify-between border-b border-[var(--border-subtle)] py-1.5">
                    <span>{name}</span>
                    <span className="font-semibold tabular-nums">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
