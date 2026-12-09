import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getPublicCategories } from "@/modules/categories/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { updateBusinessCategoriesAndAreasAction } from "@/modules/merchants/actions";

export default async function MerchantCataloguePage() {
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
        description="Complete your business profile before configuring categories and capabilities."
      />
    );
  }

  const [categories, { data: selectedCats }, { data: selectedAreas }] = await Promise.all([
    getPublicCategories(),
    supabase.from("business_categories").select("category_id").eq("business_id", biz.id),
    supabase.from("business_service_areas").select("location_id").eq("business_id", biz.id),
  ]);

  const currentCatIds = new Set((selectedCats ?? []).map((c) => c.category_id));
  const currentLocIds = (selectedAreas ?? []).map((a) => a.location_id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        Categories &amp; Capabilities
      </h1>
      <Card>
        <CardHeader>
          <CardTitle>Supported Categories</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={async (formData: FormData) => {
              "use server";
              const categoryIds = formData.getAll("category_ids").map(String);
              await updateBusinessCategoriesAndAreasAction({
                businessId: biz.id,
                categoryIds,
                locationIds: currentLocIds,
              });
            }}
            className="space-y-4"
          >
            <div className="grid gap-2 sm:grid-cols-2">
              {categories.map((cat) => (
                <label
                  key={cat.id}
                  className="flex items-center gap-2.5 rounded-md border border-[var(--border-subtle)] p-3 text-sm"
                >
                  <input
                    type="checkbox"
                    name="category_ids"
                    value={cat.id}
                    defaultChecked={currentCatIds.has(cat.id)}
                    className="h-4 w-4 rounded"
                  />
                  <span>{cat.name}</span>
                </label>
              ))}
            </div>
            <button
              type="submit"
              className="rounded-md bg-[#14532D] px-4 py-2 text-sm font-medium text-white dark:bg-emerald-600"
            >
              Save Categories
            </button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
