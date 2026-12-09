import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { updateLocationCoverageAction } from "@/modules/admin/actions";
import type { CoverageStatus } from "@/types/database";

export default async function AdminLocationsPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();

  const { data: locations } = await admin
    .from("locations")
    .select("*")
    .order("sort_order", { ascending: true });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        Location &amp; Coverage Control
      </h1>
      <div className="space-y-2">
        {(locations ?? []).map((loc) => (
          <Card key={loc.id}>
            <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">{loc.name}</p>
                <p className="text-xs text-[var(--text-muted)]">{loc.region_name} Region</p>
              </div>
              <form
                action={async (formData: FormData) => {
                  "use server";
                  const status = formData.get("coverage_status") as CoverageStatus;
                  await updateLocationCoverageAction(loc.id, status);
                }}
                className="flex items-center gap-2"
              >
                <select
                  name="coverage_status"
                  defaultValue={loc.coverage_status}
                  className="h-8 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
                >
                  <option value="available_for_registration">Available for registration</option>
                  <option value="limited_coverage">Limited merchant coverage</option>
                  <option value="active_network">Active merchant network</option>
                  <option value="temporarily_unavailable">Temporarily unavailable</option>
                </select>
                <button
                  type="submit"
                  className="h-8 rounded bg-[#14532D] px-3 text-xs font-medium text-white dark:bg-emerald-600"
                >
                  Update
                </button>
              </form>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
