import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";

export default async function MerchantAnalyticsPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data: biz } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_profile_id", auth.userId)
    .maybeSingle();

  const { data: leads } = biz
    ? await supabase.from("leads").select("status").eq("business_id", biz.id)
    : { data: [] };

  const all = leads ?? [];
  const total = all.length;
  const accepted = all.filter((l) =>
    ["accepted", "reviewing", "preparing_quote", "contacted", "quoted", "customer_reviewing", "follow_up_required", "won"].includes(l.status)
  ).length;
  const quoted = all.filter((l) => ["quoted", "customer_reviewing", "follow_up_required", "won"].includes(l.status)).length;
  const won = all.filter((l) => l.status === "won").length;

  const funnel = [
    { label: "Total Leads Matched", count: total, pct: 100 },
    { label: "Accepted Leads", count: accepted, pct: total > 0 ? Math.round((accepted / total) * 100) : 0 },
    { label: "Price Quotes Sent", count: quoted, pct: total > 0 ? Math.round((quoted / total) * 100) : 0 },
    { label: "Confirmed Sales (Won)", count: won, pct: total > 0 ? Math.round((won / total) * 100) : 0 },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Business Performance"
        description="Live conversion metrics from your matched customer requests, quotes, and won sales."
      />
      {total === 0 ? (
        <EmptyState
          title="No lead activity yet"
          description="Real conversion metrics will populate automatically as your business receives and quotes leads."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Leads" value={total} />
            <StatCard label="Acceptance Rate" value={`${Math.round((accepted / total) * 100)}%`} />
            <StatCard label="Quote Rate" value={`${Math.round((quoted / total) * 100)}%`} />
            <StatCard label="Win Rate" value={`${Math.round((won / total) * 100)}%`} tone="brand" />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Lead-to-Win Conversion Funnel</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {funnel.map((step, idx) => (
                <div key={step.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[var(--text-primary)]">{step.label}</span>
                    <span className="text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                      {step.count} ({step.pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className={
                        idx === funnel.length - 1
                          ? "h-full rounded-full bg-[#DC2626] dark:bg-[#EF4444]"
                          : "h-full rounded-full bg-[#111827] dark:bg-gray-400"
                      }
                      style={{ width: `${Math.max(step.pct, step.count > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
