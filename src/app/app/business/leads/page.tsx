import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterToolbar } from "@/components/ui/FilterToolbar";
import { getLeadStatusMeta, getUrgencyMeta } from "@/lib/status";
import { formatDate } from "@/lib/utils";

const ACTIVE_STAGES = [
  "reviewing",
  "accepted",
  "preparing_quote",
  "contacted",
  "customer_reviewing",
  "follow_up_required",
];

export default async function MerchantLeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const [{ q, status }, auth] = await Promise.all([
    searchParams,
    requireRole(["merchant", "admin", "owner"]),
  ]);
  const supabase = await createClient();

  const { data: biz } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_profile_id", auth.userId)
    .maybeSingle();

  const { data: leads } = biz
    ? await supabase
        .from("leads")
        .select("id, status, created_at, purchase_requests(title, urgency)")
        .eq("business_id", biz.id)
        .order("created_at", { ascending: false })
    : { data: [] };

  const allLeads = leads ?? [];
  const query = (q ?? "").trim().toLowerCase();
  const statusFilter = status ?? "all";

  const filtered = allLeads.filter((l) => {
    const req = (Array.isArray(l.purchase_requests)
      ? l.purchase_requests[0]
      : l.purchase_requests) as { title?: string } | null;
    const matchesQuery = !query || (req?.title ?? "").toLowerCase().includes(query);
    if (!matchesQuery) return false;
    if (statusFilter === "new") return l.status === "new";
    if (statusFilter === "active") return ACTIVE_STAGES.includes(l.status);
    if (statusFilter === "quoted") return l.status === "quoted";
    if (statusFilter === "won") return l.status === "won";
    if (statusFilter === "closed") return l.status === "lost" || l.status === "declined" || l.status === "expired";
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Sales Pipeline"
        description="Track every customer request step-by-step: Accept → Send Price Quote → Contact Customer → Mark Won or Lost."
      />

      <FilterToolbar
        basePath="/app/business/leads"
        initialQuery={q ?? ""}
        initialStatus={statusFilter}
        searchPlaceholder="Search pipeline by title..."
        resultCount={filtered.length}
        statusOptions={[
          { value: "all", label: "All", count: allLeads.length },
          { value: "new", label: "New", count: allLeads.filter((l) => l.status === "new").length },
          { value: "active", label: "Active", count: allLeads.filter((l) => ACTIVE_STAGES.includes(l.status)).length },
          { value: "quoted", label: "Quoted", count: allLeads.filter((l) => l.status === "quoted").length },
          { value: "won", label: "Won", count: allLeads.filter((l) => l.status === "won").length },
          {
            value: "closed",
            label: "Lost / Declined",
            count: allLeads.filter((l) => ["lost", "declined", "expired"].includes(l.status)).length,
          },
        ]}
      />

      <DataTable
        caption="Merchant lead pipeline"
        rows={filtered}
        rowKey={(l) => l.id}
        emptyTitle={allLeads.length === 0 ? "No leads in pipeline" : "No matching leads"}
        emptyDescription={
          allLeads.length === 0
            ? "Accepted incoming requests move here so you can quote, contact, and track won/lost outcomes."
            : "Try clearing your search or selecting a different stage."
        }
        columns={[
          {
            key: "title",
            header: "Opportunity",
            render: (l) => {
              const req = Array.isArray(l.purchase_requests)
                ? l.purchase_requests[0]
                : l.purchase_requests;
              return (
                <Link
                  href={`/app/business/leads/${l.id}`}
                  className="font-medium text-[var(--text-primary)] hover:text-[#DC2626] dark:hover:text-[#F87171]"
                >
                  {(req as { title?: string } | null)?.title ?? "Lead"}
                </Link>
              );
            },
          },
          {
            key: "urgency",
            header: "Urgency",
            render: (l) => {
              const req = Array.isArray(l.purchase_requests)
                ? l.purchase_requests[0]
                : l.purchase_requests;
              const urg = (req as { urgency?: string } | null)?.urgency ?? "normal";
              const meta = getUrgencyMeta(urg);
              return <Badge tone={meta.tone}>{meta.label}</Badge>;
            },
          },
          {
            key: "created",
            header: "Received",
            render: (l) => (
              <span className="text-xs text-[var(--text-muted)]">{formatDate(l.created_at)}</span>
            ),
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
