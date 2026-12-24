import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getActiveLocations } from "@/modules/locations/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { updateBusinessCategoriesAndAreasAction } from "@/modules/merchants/actions";

export default async function MerchantLocationsPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data: biz } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_profile_id", auth.userId)
    .maybeSingle();

  if (!biz) {
    return (
      <EmptyState
        title="Register your business first"
        description="Complete your business profile before configuring service areas."
      />
    );
  }

  const [locations, { data: selectedCats }, { data: selectedAreas }] = await Promise.all([
    getActiveLocations(),
    supabase.from("business_categories").select("category_id").eq("business_id", biz.id),
    supabase.from("business_service_areas").select("location_id").eq("business_id", biz.id),
  ]);

  const currentCatIds = (selectedCats ?? []).map((c) => c.category_id);
  const currentLocIds = new Set((selectedAreas ?? []).map((a) => a.location_id));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Delivery Districts"
        description="Choose every Ugandan district where your business delivers products or provides services."
      />
      <Card>
        <CardHeader>
          <CardTitle>Districts Served in Uganda</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm
            action={async (formData: FormData) => {
              "use server";
              const locationIds = formData.getAll("location_ids").map(String);
              return updateBusinessCategoriesAndAreasAction({
                businessId: biz.id,
                categoryIds: currentCatIds,
                locationIds,
              });
            }}
            successTitle="Delivery districts saved"
            successDescription="Your service coverage has been updated across Uganda."
            className="space-y-4"
          >
            <div className="grid gap-2 sm:grid-cols-3">
              {locations.map((loc) => (
                <label
                  key={loc.id}
                  className="flex items-center gap-2 rounded-md border border-[var(--border-subtle)] p-2.5 text-sm"
                >
                  <input
                    type="checkbox"
                    name="location_ids"
                    value={loc.id}
                    defaultChecked={currentLocIds.has(loc.id)}
                    className="h-4 w-4 rounded"
                  />
                  <span>{loc.name}</span>
                </label>
              ))}
            </div>
            <ActionSubmitButton>Save Delivery Districts</ActionSubmitButton>
          </ActionForm>
        </CardContent>
      </Card>
    </div>
  );
}
