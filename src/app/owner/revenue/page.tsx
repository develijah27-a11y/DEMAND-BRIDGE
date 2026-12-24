import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterToolbar } from "@/components/ui/FilterToolbar";
import { formatStatusLabel, getPaymentStatusMeta } from "@/lib/status";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function OwnerRevenuePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const [{ q, status }] = await Promise.all([
    searchParams,
    requireRole(["owner"]),
  ]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("billing_records")
    .select("*, businesses(name)")
    .order("created_at", { ascending: false })
    .limit(100);

  const all = data ?? [];
  const query = (q ?? "").trim().toLowerCase();
  const statusFilter = status ?? "all";

  const filtered = all.filter((r) => {
    const biz = (Array.isArray(r.businesses) ? r.businesses[0] : r.businesses) as { name?: string } | null;
    const matchesQuery =
      !query ||
      r.description.toLowerCase().includes(query) ||
      (biz?.name ?? "").toLowerCase().includes(query);
    if (!matchesQuery) return false;
    if (statusFilter === "paid") return r.status === "paid";
    if (statusFilter === "pending") return r.status === "pending" || r.status === "invoiced";
    if (statusFilter === "disputed") return r.status === "disputed" || r.dispute_status === "open";
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Platform Revenue Ledger"
        description="Complete commercial record of pay-per-lead charges and merchant subscriptions."
      />

      <FilterToolbar
        basePath="/owner/revenue"
        initialQuery={q ?? ""}
        initialStatus={statusFilter}
        searchPlaceholder="Search by merchant or description..."
        resultCount={filtered.length}
        statusOptions={[
          { value: "all", label: "All", count: all.length },
          { value: "paid", label: "Paid", count: all.filter((r) => r.status === "paid").length },
          { value: "pending", label: "Pending", count: all.filter((r) => r.status === "pending" || r.status === "invoiced").length },
          { value: "disputed", label: "Disputed", count: all.filter((r) => r.status === "disputed" || r.dispute_status === "open").length },
        ]}
      />

      <DataTable
        caption="Platform revenue ledger"
        rows={filtered}
        rowKey={(r) => r.id}
        emptyTitle={all.length === 0 ? "No billing records yet" : "No matching billing records"}
        emptyDescription="Lead and subscription charges appear here."
        columns={[
          {
            key: "merchant",
            header: "Merchant / Description",
            render: (r) => {
              const biz = (Array.isArray(r.businesses) ? r.businesses[0] : r.businesses) as { name?: string } | null;
              return (
                <div>
                  <p className="font-medium text-[var(--text-primary)]">{biz?.name ?? "Merchant"}</p>
                  <p className="text-xs text-[var(--text-muted)]">{r.description}</p>
                </div>
              );
            },
          },
          {
            key: "type",
            header: "Charge Type",
            render: (r) => (
              <span className="text-xs text-[var(--text-secondary)]">
                {formatStatusLabel(r.charge_type)}
              </span>
            ),
          },
          {
            key: "created",
            header: "Date",
            render: (r) => <span className="text-xs text-[var(--text-muted)]">{formatDate(r.created_at)}</span>,
          },
          {
            key: "amount",
            header: "Amount",
            align: "right",
            render: (r) => <span className="font-semibold tabular-nums">{formatUGX(r.amount_ugx)}</span>,
          },
          {
            key: "status",
            header: "Status",
            align: "right",
            render: (r) => {
              const meta = getPaymentStatusMeta(r.status);
              return <Badge tone={meta.tone}>{meta.label}</Badge>;
            },
          },
        ]}
      />
    </div>
  );
}
