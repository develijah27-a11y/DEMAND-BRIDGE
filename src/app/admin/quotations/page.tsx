import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterToolbar } from "@/components/ui/FilterToolbar";
import { getQuotationStatusMeta } from "@/lib/status";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function AdminQuotationsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const [{ q, status }] = await Promise.all([
    searchParams,
    requireRole(["admin", "owner"]),
  ]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("quotations")
    .select("id, request_id, title, total_ugx, status, valid_until, businesses(name)")
    .order("created_at", { ascending: false })
    .limit(150);

  const all = data ?? [];
  const query = (q ?? "").trim().toLowerCase();
  const statusFilter = status ?? "all";

  const filtered = all.filter((item) => {
    const biz = (Array.isArray(item.businesses) ? item.businesses[0] : item.businesses) as { name?: string } | null;
    const matchesQuery =
      !query ||
      item.title.toLowerCase().includes(query) ||
      (biz?.name ?? "").toLowerCase().includes(query);
    if (!matchesQuery) return false;
    if (statusFilter === "submitted") return ["submitted", "viewed", "shortlisted"].includes(item.status);
    if (statusFilter === "selected") return item.status === "selected";
    if (statusFilter === "rejected") return item.status === "rejected" || item.status === "withdrawn" || item.status === "expired";
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Quotations"
        description="Review merchant quotations submitted across customer requests."
      />

      <FilterToolbar
        basePath="/admin/quotations"
        initialQuery={q ?? ""}
        initialStatus={statusFilter}
        searchPlaceholder="Search by quote title or merchant..."
        resultCount={filtered.length}
        statusOptions={[
          { value: "all", label: "All", count: all.length },
          { value: "submitted", label: "Open", count: all.filter((i) => ["submitted", "viewed", "shortlisted"].includes(i.status)).length },
          { value: "selected", label: "Selected", count: all.filter((i) => i.status === "selected").length },
          { value: "rejected", label: "Closed / Rejected", count: all.filter((i) => ["rejected", "withdrawn", "expired"].includes(i.status)).length },
        ]}
      />

      <DataTable
        caption="Submitted quotations"
        rows={filtered}
        rowKey={(item) => item.id}
        emptyTitle={all.length === 0 ? "No quotations yet" : "No matching quotations"}
        emptyDescription="Merchant quotations appear here."
        columns={[
          {
            key: "title",
            header: "Quotation",
            render: (item) => (
              <Link
                href={`/admin/requests/${item.request_id}`}
                className="font-medium text-[var(--text-primary)] hover:text-[#DC2626] dark:hover:text-[#F87171]"
              >
                {item.title}
              </Link>
            ),
          },
          {
            key: "business",
            header: "Merchant",
            render: (item) => {
              const biz = Array.isArray(item.businesses) ? item.businesses[0] : item.businesses;
              return <span className="text-xs text-[var(--text-secondary)]">{(biz as { name?: string } | null)?.name ?? "—"}</span>;
            },
          },
          {
            key: "total",
            header: "Total",
            align: "right",
            render: (item) => <span className="font-semibold tabular-nums">{formatUGX(item.total_ugx)}</span>,
          },
          {
            key: "valid",
            header: "Valid Until",
            render: (item) => <span className="text-xs text-[var(--text-muted)]">{formatDate(item.valid_until)}</span>,
          },
          {
            key: "status",
            header: "Status",
            align: "right",
            render: (item) => {
              const meta = getQuotationStatusMeta(item.status);
              return <Badge tone={meta.tone}>{meta.label}</Badge>;
            },
          },
        ]}
      />
    </div>
  );
}
