import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatUGX } from "@/lib/utils";

export default async function OwnerCategoriesPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const { data: categories } = await admin
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true });

  const list = categories ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Category Pricing & Performance"
        description="Overview of active marketplace categories and configured pay-per-lead fees."
      />
      <DataTable
        caption="Marketplace categories"
        rows={list}
        rowKey={(c) => c.id}
        emptyTitle="No categories configured"
        emptyDescription="Add categories in Operations Console to populate pricing."
        columns={[
          {
            key: "name",
            header: "Category",
            render: (c) => (
              <div>
                <p className="font-medium text-[var(--text-primary)]">{c.name}</p>
                <p className="font-mono text-xs text-[var(--text-muted)]">{c.slug}</p>
              </div>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (c) => (
              <Badge tone={c.is_active ? "success" : "neutral"}>
                {c.is_active ? "Active" : "Inactive"}
              </Badge>
            ),
          },
          {
            key: "price",
            header: "Lead Price",
            align: "right",
            render: (c) => (
              <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                {formatUGX(c.lead_price_ugx)}
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}
