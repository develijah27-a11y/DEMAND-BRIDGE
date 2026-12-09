import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";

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

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Conversion Reports</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {Object.entries(counts).length === 0 ? (
          <Card className="sm:col-span-3">
            <CardContent className="p-6 text-center text-sm text-[var(--text-secondary)]">
              No platform events recorded yet.
            </CardContent>
          </Card>
        ) : (
          Object.entries(counts).map(([name, count]) => (
            <Card key={name}>
              <CardContent className="p-4">
                <p className="text-xs text-[var(--text-muted)]">{name}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{count}</p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
