import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { formatUGX } from "@/lib/utils";
import { upsertCategoryAction } from "@/modules/admin/actions";

export default async function AdminCategoriesPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();

  const { data: categories } = await admin
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Category Management</h1>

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
              className="h-9 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            />
            <input
              name="slug"
              required
              placeholder="slug-name"
              className="h-9 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            />
            <input
              name="lead_price_ugx"
              type="number"
              defaultValue={3000}
              required
              className="h-9 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            />
            <button
              type="submit"
              className="h-9 rounded bg-[#14532D] px-3 text-xs font-medium text-white dark:bg-emerald-600"
            >
              Save Category
            </button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-2">
        {(categories ?? []).map((cat) => (
          <Card key={cat.id}>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">{cat.name}</p>
                <p className="text-xs text-[var(--text-muted)]">
                  Slug: {cat.slug} · Lead Price: {formatUGX(cat.lead_price_ugx)}
                </p>
              </div>
              <Badge tone={cat.is_active ? "success" : "neutral"}>
                {cat.is_active ? "Active" : "Inactive"}
              </Badge>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
