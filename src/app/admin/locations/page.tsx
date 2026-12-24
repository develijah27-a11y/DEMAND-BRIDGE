import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { Select } from "@/components/ui/Input";
import { getCoverageStatusMeta } from "@/lib/status";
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
      <PageHeader
        title="Districts & Coverage Control"
        description="Manage regional availability and merchant network readiness across Uganda."
      />
      <div className="space-y-2.5">
        {(locations ?? []).map((loc) => {
          const meta = getCoverageStatusMeta(loc.coverage_status);
          return (
            <Card key={loc.id}>
              <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{loc.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">{loc.region_name} Region</p>
                  </div>
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                </div>
                <ActionForm
                  action={async (formData: FormData) => {
                    "use server";
                    const status = formData.get("coverage_status") as CoverageStatus;
                    return updateLocationCoverageAction(loc.id, status);
                  }}
                  successTitle="Coverage updated"
                  successDescription={`${loc.name} coverage status saved.`}
                  className="flex flex-wrap items-center gap-2"
                >
                  <Select
                    name="coverage_status"
                    defaultValue={loc.coverage_status}
                    aria-label={`Coverage status for ${loc.name}`}
                    className="h-9 w-56 text-xs"
                  >
                    <option value="available_for_registration">Available for registration</option>
                    <option value="limited_coverage">Limited merchant coverage</option>
                    <option value="active_network">Active merchant network</option>
                    <option value="temporarily_unavailable">Temporarily unavailable</option>
                  </Select>
                  <ActionSubmitButton size="sm">Update</ActionSubmitButton>
                </ActionForm>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
