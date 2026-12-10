import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getPublicCategories } from "@/modules/categories/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  addBusinessCapabilityAction,
  deleteBusinessCapabilityAction,
  updateBusinessCategoriesAndAreasAction,
} from "@/modules/merchants/actions";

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

  const [categories, { data: selectedCats }, { data: selectedAreas }, { data: capabilities }] =
    await Promise.all([
      getPublicCategories(),
      supabase.from("business_categories").select("category_id").eq("business_id", biz.id),
      supabase.from("business_service_areas").select("location_id").eq("business_id", biz.id),
      supabase
        .from("business_capabilities")
        .select("*")
        .eq("business_id", biz.id)
        .order("created_at", { ascending: false }),
    ]);

  const currentCatIds = new Set((selectedCats ?? []).map((c) => c.category_id));
  const currentLocIds = (selectedAreas ?? []).map((a) => a.location_id);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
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

      {/* Specific Products, Services & Procurement Capabilities */}
      <Card>
        <CardHeader>
          <CardTitle>Products, Services &amp; Keywords (Used by Matching Engine)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <form
            action={async (formData: FormData) => {
              "use server";
              await addBusinessCapabilityAction({
                businessId: biz.id,
                capabilityType: String(formData.get("capability_type")) as "product" | "service" | "procurement",
                title: String(formData.get("title") || ""),
                description: String(formData.get("description") || ""),
                keywordsCsv: String(formData.get("keywords") || ""),
              });
            }}
            className="grid gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-4 sm:grid-cols-2"
          >
            <select
              name="capability_type"
              required
              className="h-9 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            >
              <option value="product">Product Supply</option>
              <option value="service">Service Delivery</option>
              <option value="procurement">Bulk / Procurement</option>
            </select>
            <input
              name="title"
              required
              placeholder="e.g., Hybrid Solar Inverters & Lithium Batteries"
              className="h-9 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            />
            <input
              name="keywords"
              required
              placeholder="Keywords (comma-separated: solar, inverter, 5kva, lithium)"
              className="h-9 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs sm:col-span-2"
            />
            <input
              name="description"
              placeholder="Optional brief details..."
              className="h-9 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs sm:col-span-2"
            />
            <div>
              <button
                type="submit"
                className="h-9 rounded bg-[#14532D] px-4 text-xs font-medium text-white dark:bg-emerald-600"
              >
                Add Capability
              </button>
            </div>
          </form>

          {(capabilities ?? []).length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Add your specific products or services above so DemandBridge matches you to higher-relevance requests.
            </p>
          ) : (
            <div className="space-y-2">
              {(capabilities ?? []).map((cap) => (
                <div
                  key={cap.id}
                  className="flex flex-col justify-between gap-2 rounded-md border border-[var(--border-subtle)] p-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge>{cap.capability_type}</Badge>
                      <span className="text-sm font-semibold text-[var(--text-primary)]">{cap.title}</span>
                    </div>
                    {cap.keywords?.length ? (
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Keywords: {cap.keywords.join(", ")}
                      </p>
                    ) : null}
                  </div>
                  <form
                    action={async () => {
                      "use server";
                      await deleteBusinessCapabilityAction(cap.id);
                    }}
                  >
                    <button
                      type="submit"
                      className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                    >
                      Remove
                    </button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
