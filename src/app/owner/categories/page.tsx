import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { formatUGX } from "@/lib/utils";

export default async function OwnerCategoriesPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const { data: categories } = await admin
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        Category Pricing &amp; Performance
      </h1>
      <div className="space-y-2">
        {(categories ?? []).map((c) => (
          <Card key={c.id}>
            <CardContent className="flex items-center justify-between p-4">
              <span className="text-sm font-medium text-[var(--text-primary)]">{c.name}</span>
              <span className="text-sm font-semibold tabular-nums text-[var(--text-secondary)]">
                Lead Price: {formatUGX(c.lead_price_ugx)}
              </span>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
