import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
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
  const maxCategoryCount = topCategories[0]?.[1] ?? 1;
  const maxDistrictCount = topDistricts[0]?.[1] ?? 1;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader
        title="Platform Analytics & Demand Intelligence"
        description="Conversion funnel and geographic demand derived strictly from genuine platform records."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <StatCard label="Requests" value={reqList.length} />
        <StatCard
          label="Unfulfilled"
          value={unfulfilledCount}
          tone={unfulfilledCount > 0 ? "attention" : "default"}
        />
        <StatCard label="Leads Delivered" value={leadList.length} />
        <StatCard label="Response Rate" value={responseRate} />
        <StatCard label="Quotations" value={quotes ?? 0} />
        <StatCard label="Confirmed Sales" value={sales ?? 0} tone="brand" />
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-2 p-5">
          <span className="text-sm font-medium text-[var(--text-secondary)]">
            Average Stated Customer Max Budget
          </span>
          <span className="text-xl font-bold tabular-nums text-[var(--text-primary)]">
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
              <div className="space-y-3.5 text-sm">
                {topCategories.map(([name, count]) => {
                  const pct = Math.max(Math.round((count / maxCategoryCount) * 100), 4);
                  return (
                    <div key={name} className="space-y-1">
                      <div className="flex justify-between gap-2">
                        <span className="truncate font-medium text-[var(--text-primary)]">{name}</span>
                        <span className="shrink-0 font-semibold tabular-nums text-[var(--text-secondary)]">
                          {count}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full rounded-full bg-[#DC2626] dark:bg-[#EF4444]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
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
              <div className="space-y-3.5 text-sm">
                {topDistricts.map(([name, count]) => {
                  const pct = Math.max(Math.round((count / maxDistrictCount) * 100), 4);
                  return (
                    <div key={name} className="space-y-1">
                      <div className="flex justify-between gap-2">
                        <span className="truncate font-medium text-[var(--text-primary)]">{name}</span>
                        <span className="shrink-0 font-semibold tabular-nums text-[var(--text-secondary)]">
                          {count}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full rounded-full bg-[#111827] dark:bg-gray-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
