import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { getCoverageStatusMeta } from "@/lib/status";

export default async function OwnerCoveragePage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const { data: locations } = await admin
    .from("locations")
    .select("*")
    .order("sort_order", { ascending: true });

  const list = locations ?? [];
  const activeCount = list.filter((l) => l.coverage_status === "active_network").length;
  const limitedCount = list.filter((l) => l.coverage_status === "limited_coverage").length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Geographic Coverage"
        description="Readiness of verified merchant networks across Ugandan districts."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Districts" value={list.length} />
        <StatCard label="Active Networks" value={activeCount} tone="brand" />
        <StatCard label="Limited Coverage" value={limitedCount} tone={limitedCount > 0 ? "attention" : "default"} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((l) => {
          const meta = getCoverageStatusMeta(l.coverage_status);
          return (
            <Card key={l.id}>
              <CardContent className="flex items-center justify-between gap-2 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--text-primary)]">{l.name}</p>
                  <p className="text-xs text-[var(--text-muted)]">{l.region_name}</p>
                </div>
                <Badge tone={meta.tone}>{meta.label}</Badge>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
