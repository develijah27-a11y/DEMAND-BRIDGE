import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { FieldLabel, Input } from "@/components/ui/Input";
import { formatUGX } from "@/lib/utils";
import { toggleCategoryActiveAction, upsertCategoryAction } from "@/modules/admin/actions";

export default async function AdminCategoriesPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();

  const { data: categories } = await admin
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Category Management"
        description="Configure active categories, public visibility, and pay-per-lead pricing in UGX."
      />

      <Card>
        <CardHeader>
          <CardTitle>Add or Update Category</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm
            action={async (formData: FormData) => {
              "use server";
              return upsertCategoryAction({
                name: String(formData.get("name") || ""),
                slug: String(formData.get("slug") || ""),
                description: String(formData.get("description") || ""),
                lead_price_ugx: Number(formData.get("lead_price_ugx") || 3000),
                is_active: true,
                is_visible_publicly: true,
              });
            }}
            successTitle="Category saved"
            successDescription="Public categories and matching rules have been updated."
            resetOnSuccess
            className="grid gap-3 sm:grid-cols-4 sm:items-end"
          >
            <div>
              <FieldLabel htmlFor="cat-name" required>Name</FieldLabel>
              <Input id="cat-name" name="name" required placeholder="Category name" />
            </div>
            <div>
              <FieldLabel htmlFor="cat-slug" required>Slug</FieldLabel>
              <Input id="cat-slug" name="slug" required placeholder="slug-name" />
            </div>
            <div>
              <FieldLabel htmlFor="cat-price" required>Lead Price (UGX)</FieldLabel>
              <Input id="cat-price" name="lead_price_ugx" type="number" defaultValue={3000} min={0} required />
            </div>
            <ActionSubmitButton className="w-full sm:w-auto">Save Category</ActionSubmitButton>
          </ActionForm>
        </CardContent>
      </Card>

      <div className="space-y-2.5">
        {(categories ?? []).map((cat) => (
          <Card key={cat.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">{cat.name}</p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Slug: <span className="font-mono">{cat.slug}</span> · Lead Price:{" "}
                  <strong className="tabular-nums text-[var(--text-primary)]">{formatUGX(cat.lead_price_ugx)}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={cat.is_active ? "success" : "neutral"}>
                  {cat.is_active ? "Active" : "Inactive"}
                </Badge>
                <ActionForm
                  action={async () => {
                    "use server";
                    return toggleCategoryActiveAction({
                      categoryId: cat.id,
                      isActive: !cat.is_active,
                    });
                  }}
                  successTitle={cat.is_active ? "Category deactivated" : "Category activated"}
                >
                  <ActionSubmitButton variant="outline" size="sm">
                    {cat.is_active ? "Deactivate" : "Activate"}
                  </ActionSubmitButton>
                </ActionForm>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
