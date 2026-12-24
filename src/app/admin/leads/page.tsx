import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterToolbar } from "@/components/ui/FilterToolbar";
import { getLeadStatusMeta } from "@/lib/status";
import { formatDate, formatUGX } from "@/lib/utils";

const ACTIVE_STAGES = [
  "reviewing",
  "accepted",
  "preparing_quote",
  "contacted",
  "customer_reviewing",
  "follow_up_required",
];

export default async function AdminLeadsPage({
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
    .from("leads")
    .select("id, request_id, status, lead_fee_ugx, created_at, businesses(name), purchase_requests(title)")
    .order("created_at", { ascending: false })
    .limit(150);

  const all = data ?? [];
  const query = (q ?? "").trim().toLowerCase();
  const statusFilter = status ?? "all";

  const filtered = all.filter((l) => {
    const req = (Array.isArray(l.purchase_requests) ? l.purchase_requests[0] : l.purchase_requests) as { title?: string } | null;
    const biz = (Array.isArray(l.businesses) ? l.businesses[0] : l.businesses) as { name?: string } | null;
    const matchesQuery =
      !query ||
      (req?.title ?? "").toLowerCase().includes(query) ||
      (biz?.name ?? "").toLowerCase().includes(query);
    if (!matchesQuery) return false;
    if (statusFilter === "new") return l.status === "new";
    if (statusFilter === "active") return ACTIVE_STAGES.includes(l.status);
    if (statusFilter === "quoted") return l.status === "quoted";
    if (statusFilter === "won") return l.status === "won";
    if (statusFilter === "closed") return ["lost", "declined", "expired"].includes(l.status);
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Leads Overview"
        description="Track delivered leads, merchant acceptance, and conversion stages."
      />

      <FilterToolbar
        basePath="/admin/leads"
        initialQuery={q ?? ""}
        initialStatus={statusFilter}
        searchPlaceholder="Search by request or merchant..."
        resultCount={filtered.length}
        statusOptions={[
          { value: "all", label: "All", count: all.length },
          { value: "new", label: "New", count: all.filter((l) => l.status === "new").length },
          { value: "active", label: "Active", count: all.filter((l) => ACTIVE_STAGES.includes(l.status)).length },
          { value: "quoted", label: "Quoted", count: all.filter((l) => l.status === "quoted").length },
          { value: "won", label: "Won", count: all.filter((l) => l.status === "won").length },
          { value: "closed", label: "Lost / Declined", count: all.filter((l) => ["lost", "declined", "expired"].includes(l.status)).length },
        ]}
      />

      <DataTable
        caption="Platform leads"
        rows={filtered}
        rowKey={(l) => l.id}
        emptyTitle={all.length === 0 ? "No leads yet" : "No matching leads"}
        emptyDescription="Delivered leads appear here."
        columns={[
          {
            key: "request",
            header: "Request",
            render: (l) => {
              const req = Array.isArray(l.purchase_requests) ? l.purchase_requests[0] : l.purchase_requests;
              return (
                <Link
                  href={`/admin/requests/${l.request_id}`}
                  className="font-medium text-[var(--text-primary)] hover:text-[#DC2626] dark:hover:text-[#F87171]"
                >
                  {(req as { title?: string } | null)?.title ?? "Request"}
                </Link>
              );
            },
          },
          {
            key: "business",
            header: "Merchant",
            render: (l) => {
              const biz = Array.isArray(l.businesses) ? l.businesses[0] : l.businesses;
              return <span className="text-xs text-[var(--text-secondary)]">{(biz as { name?: string } | null)?.name ?? "—"}</span>;
            },
          },
          {
            key: "fee",
            header: "Lead Fee",
            align: "right",
            render: (l) => <span className="tabular-nums text-xs">{formatUGX(l.lead_fee_ugx)}</span>,
          },
          {
            key: "created",
            header: "Delivered",
            render: (l) => <span className="text-xs text-[var(--text-muted)]">{formatDate(l.created_at)}</span>,
          },
          {
            key: "status",
            header: "Stage",
            align: "right",
            render: (l) => {
              const meta = getLeadStatusMeta(l.status);
              return <Badge tone={meta.tone}>{meta.label}</Badge>;
            },
          },
        ]}
      />
    </div>
  );
}
