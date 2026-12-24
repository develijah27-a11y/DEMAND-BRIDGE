import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getPublicCategories } from "@/modules/categories/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { CapabilityShowcaseForm } from "./CapabilityShowcaseForm";
import { formatUGX } from "@/lib/utils";
import {
  deleteBusinessCapabilityAction,
  toggleBusinessCapabilityAvailabilityAction,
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
      <PageHeader
        title="Products & Services"
        description="Select your supported categories and showcase products or services to improve request matching."
      />

      <Card>
        <CardHeader>
          <CardTitle>Supported Categories</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm
            action={async (formData: FormData) => {
              "use server";
              const categoryIds = formData.getAll("category_ids").map(String);
              return updateBusinessCategoriesAndAreasAction({
                businessId: biz.id,
                categoryIds,
                locationIds: currentLocIds,
              });
            }}
            successTitle="Categories saved"
            successDescription="Your supported categories have been updated for order matching."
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
            <ActionSubmitButton>Save Categories</ActionSubmitButton>
          </ActionForm>
        </CardContent>
      </Card>

      {/* Specific Products, Services & Procurement Capabilities */}
      <Card>
        <CardHeader>
          <CardTitle>Optional Catalogue Showcase &amp; Matching Keywords</CardTitle>
          <p className="text-xs text-[var(--text-muted)]">
            Showcase what your business offers (with optional indicative prices, photos, and availability). Customers still send structured requests so you can quote competitively.
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <CapabilityShowcaseForm businessId={biz.id} />

          {(capabilities ?? []).length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Add your products or services above so DemandBridge matches you to relevant customer requests and showcases your offerings on your public profile.
            </p>
          ) : (
            <div className="space-y-2.5">
              {(capabilities ?? []).map((cap) => {
                const c = cap as typeof cap & { indicative_price_ugx?: number | null };
                return (
                  <div
                    key={cap.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-[var(--border-subtle)] p-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge>{cap.capability_type}</Badge>
                        <Badge tone={cap.is_available ? "success" : "neutral"}>
                          {cap.is_available ? "Available" : "Unavailable"}
                        </Badge>
                        <span className="text-sm font-semibold text-[var(--text-primary)]">{cap.title}</span>
                        {c.indicative_price_ugx ? (
                          <span className="text-xs font-semibold text-[#DC2626] dark:text-[#EF4444]">
                            From {formatUGX(c.indicative_price_ugx)}
                          </span>
                        ) : null}
                      </div>
                      {cap.description ? (
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">{cap.description}</p>
                      ) : null}
                      {cap.keywords?.length ? (
                        <p className="mt-1 text-xs text-[var(--text-muted)]">
                          Keywords: {cap.keywords.join(", ")}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <ActionForm
                        action={async () => {
                          "use server";
                          return toggleBusinessCapabilityAvailabilityAction({
                            capabilityId: cap.id,
                            isAvailable: !cap.is_available,
                          });
                        }}
                        successTitle={cap.is_available ? "Marked unavailable" : "Marked available"}
                      >
                        <ActionSubmitButton variant="outline" size="sm">
                          {cap.is_available ? "Mark Unavailable" : "Mark Available"}
                        </ActionSubmitButton>
                      </ActionForm>
                      <ActionForm
                        action={async () => {
                          "use server";
                          return deleteBusinessCapabilityAction(cap.id);
                        }}
                        successTitle="Catalogue item removed"
                      >
                        <ActionSubmitButton variant="ghost" size="sm" className="text-xs text-red-600 hover:underline dark:text-red-400">
                          Remove
                        </ActionSubmitButton>
                      </ActionForm>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
