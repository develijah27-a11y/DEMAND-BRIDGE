import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default async function OwnerCoveragePage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const { data: locations } = await admin
    .from("locations")
    .select("*")
    .order("sort_order", { ascending: true });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Geographic Coverage</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        {(locations ?? []).map((l) => (
          <Card key={l.id}>
            <CardContent className="flex items-center justify-between p-4">
              <span className="text-sm font-medium">{l.name}</span>
              <Badge>{l.coverage_status.replace(/_/g, " ")}</Badge>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
