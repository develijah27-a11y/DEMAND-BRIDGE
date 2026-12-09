import { getActiveLocations } from "@/modules/locations/queries";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import type { CoverageStatus } from "@/types/database";

const COVERAGE_LABELS: Record<CoverageStatus, { label: string; tone: BadgeTone }> = {
  active_network: { label: "Active Merchant Network", tone: "success" },
  limited_coverage: { label: "Limited Merchant Coverage", tone: "warning" },
  available_for_registration: { label: "Available for Registration", tone: "info" },
  temporarily_unavailable: { label: "Temporarily Unavailable", tone: "danger" },
};

export default async function CoveragePage() {
  const locations = await getActiveLocations();

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
        Uganda Service Coverage
      </h1>
      <p className="mt-3 max-w-2xl text-base text-[var(--text-secondary)]">
        Customer registration and request submission are supported across Uganda. Below is our
        honest, live supplier coverage status by district.
      </p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {locations.length === 0 ? (
          <Card className="sm:col-span-2 lg:col-span-3">
            <CardContent className="py-8 text-center text-sm text-[var(--text-secondary)]">
              District coverage data will load once the Supabase migrations are applied.
            </CardContent>
          </Card>
        ) : (
          locations.map((loc) => {
            const meta = COVERAGE_LABELS[loc.coverage_status];
            return (
              <Card key={loc.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{loc.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">{loc.region_name} Region</p>
                  </div>
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
