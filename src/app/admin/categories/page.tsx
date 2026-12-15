import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Category Management
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Configure active categories, visibility, and pay-per-lead pricing in UGX.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add or Update Category</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={async (formData: FormData) => {
              "use server";
              await upsertCategoryAction({
                name: String(formData.get("name") || ""),
                slug: String(formData.get("slug") || ""),
                description: String(formData.get("description") || ""),
                lead_price_ugx: Number(formData.get("lead_price_ugx") || 3000),
                is_active: true,
                is_visible_publicly: true,
              });
            }}
            className="grid gap-3 sm:grid-cols-4"
          >
            <input
              name="name"
              required
              placeholder="Category name"
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            />
            <input
              name="slug"
              required
              placeholder="slug-name"
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            />
            <input
              name="lead_price_ugx"
              type="number"
              defaultValue={3000}
              required
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            />
            <button
              type="submit"
              className="h-9 rounded-lg bg-[#DC2626] px-3 text-xs font-medium text-white hover:bg-[#B91C1C] dark:bg-[#EF4444]"
            >
              Save Category
            </button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-2">
        {(categories ?? []).map((cat) => (
          <Card key={cat.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">{cat.name}</p>
                <p className="text-xs text-[var(--text-muted)]">
                  Slug: {cat.slug} · Lead Price: {formatUGX(cat.lead_price_ugx)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={cat.is_active ? "success" : "neutral"}>
                  {cat.is_active ? "Active" : "Inactive"}
                </Badge>
                <form
                  action={async () => {
                    "use server";
                    await toggleCategoryActiveAction({
                      categoryId: cat.id,
                      isActive: !cat.is_active,
                    });
                  }}
                >
                  <button
                    type="submit"
                    className="rounded-md border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    {cat.is_active ? "Deactivate" : "Activate"}
                  </button>
                </form>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
