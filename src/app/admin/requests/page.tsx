import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterToolbar } from "@/components/ui/FilterToolbar";
import { formatStatusLabel, getRequestStatusMeta } from "@/lib/status";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function AdminRequestsPage({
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
    .from("purchase_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  const all = data ?? [];
  const query = (q ?? "").trim().toLowerCase();
  const statusFilter = status ?? "all";

  const filtered = all.filter((r) => {
    const matchesQuery =
      !query ||
      r.title.toLowerCase().includes(query) ||
      r.description.toLowerCase().includes(query);
    if (!matchesQuery) return false;
    if (statusFilter === "unfulfilled") return r.status === "no_available_suppliers";
    if (statusFilter === "matched") return ["matching", "matched", "partially_fulfilled"].includes(r.status);
    if (statusFilter === "offers_received") return r.status === "offers_received";
    if (statusFilter === "fulfilled") return r.status === "selected" || r.status === "fulfilled";
    if (statusFilter === "cancelled") return r.status === "cancelled" || r.status === "expired";
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Customer Requests"
        description="Inspect incoming demand, matching scores, and unfulfilled sourcing gaps."
      />

      <FilterToolbar
        basePath="/admin/requests"
        initialQuery={q ?? ""}
        initialStatus={statusFilter}
        searchPlaceholder="Search requests by title or keyword..."
        resultCount={filtered.length}
        statusOptions={[
          { value: "all", label: "All", count: all.length },
          { value: "unfulfilled", label: "Sourcing Queue", count: all.filter((r) => r.status === "no_available_suppliers").length },
          { value: "matched", label: "Matched", count: all.filter((r) => ["matching", "matched", "partially_fulfilled"].includes(r.status)).length },
          { value: "offers_received", label: "Offers Received", count: all.filter((r) => r.status === "offers_received").length },
          { value: "fulfilled", label: "Selected / Done", count: all.filter((r) => ["selected", "fulfilled"].includes(r.status)).length },
          { value: "cancelled", label: "Cancelled", count: all.filter((r) => ["cancelled", "expired"].includes(r.status)).length },
        ]}
      />

      <DataTable
        caption="All customer requests"
        rows={filtered}
        rowKey={(r) => r.id}
        emptyTitle={all.length === 0 ? "No requests yet" : "No matching requests"}
        emptyDescription={
          all.length === 0
            ? "Submitted requests appear here."
            : "Try adjusting your search or status filter."
        }
        columns={[
          {
            key: "title",
            header: "Request",
            render: (r) => (
              <Link
                href={`/admin/requests/${r.id}`}
                className="font-medium text-[var(--text-primary)] hover:text-[#DC2626] dark:hover:text-[#F87171]"
              >
                {r.title}
              </Link>
            ),
          },
          {
            key: "type",
            header: "Type",
            render: (r) => (
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {formatStatusLabel(r.request_type)}
              </span>
            ),
          },
          {
            key: "budget",
            header: "Max Budget",
            align: "right",
            render: (r) => (
              <span className="tabular-nums text-[var(--text-secondary)]">
                {formatUGX(r.budget_max_ugx)}
              </span>
            ),
          },
          {
            key: "created",
            header: "Submitted",
            render: (r) => (
              <span className="text-xs text-[var(--text-muted)]">{formatDate(r.created_at)}</span>
            ),
          },
          {
            key: "status",
            header: "Status",
            align: "right",
            render: (r) => {
              const meta = getRequestStatusMeta(r.status);
              return <Badge tone={meta.tone}>{meta.label}</Badge>;
            },
          },
        ]}
      />
    </div>
  );
}
