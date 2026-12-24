import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { formatStatusLabel } from "@/lib/status";

export default async function AdminReportsPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data: events } = await admin
    .from("platform_events")
    .select("event_name")
    .limit(500);

  const counts = (events ?? []).reduce<Record<string, number>>((acc, e) => {
    acc[e.event_name] = (acc[e.event_name] ?? 0) + 1;
    return acc;
  }, {});

  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Conversion Reports"
        description="Event counts recorded across customer requests, matching, quotations, and payments."
      />
      {entries.length === 0 ? (
        <EmptyState
          title="No platform events recorded yet"
          description="Operational event totals populate automatically as marketplace activity occurs."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map(([name, count]) => (
            <StatCard
              key={name}
              label={formatStatusLabel(name)}
              value={count}
            />
          ))}
        </div>
      )}
    </div>
  );
}
