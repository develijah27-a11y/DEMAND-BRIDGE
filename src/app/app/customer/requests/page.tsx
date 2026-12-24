import Link from "next/link";
import { Plus } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterToolbar } from "@/components/ui/FilterToolbar";
import { buttonVariants } from "@/components/ui/Button";
import { formatStatusLabel, getRequestStatusMeta } from "@/lib/status";
import { formatDate, formatUGX } from "@/lib/utils";
import type { PurchaseRequest } from "@/types/database";

const ACTIVE_STATUSES = [
  "draft",
  "pending_verification",
  "verified",
  "matching",
  "matched",
  "partially_fulfilled",
  "no_available_suppliers",
];

export default async function CustomerRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const [{ q, status }, auth] = await Promise.all([
    searchParams,
    requireRole(["customer", "admin", "owner"]),
  ]);
  const supabase = await createClient();

  const { data } = await supabase
    .from("purchase_requests")
    .select("*")
    .eq("customer_id", auth.userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  const allRequests = (data as PurchaseRequest[]) ?? [];
  const query = (q ?? "").trim().toLowerCase();
  const statusFilter = status ?? "all";

  const filtered = allRequests.filter((req) => {
    const matchesQuery =
      !query ||
      req.title.toLowerCase().includes(query) ||
      req.description.toLowerCase().includes(query);
    if (!matchesQuery) return false;
    if (statusFilter === "active") return ACTIVE_STATUSES.includes(req.status);
    if (statusFilter === "offers_received") return req.status === "offers_received";
    if (statusFilter === "completed") return req.status === "selected" || req.status === "fulfilled";
    if (statusFilter === "cancelled") return req.status === "cancelled" || req.status === "expired";
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="My Requests"
        description="Track matching progress, compare quotations, and manage active requests."
        actions={
          <Link href="/app/customer/requests/new" className={buttonVariants({ variant: "primary" })}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Request
          </Link>
        }
      />

      <FilterToolbar
        basePath="/app/customer/requests"
        initialQuery={q ?? ""}
        initialStatus={statusFilter}
        searchPlaceholder="Search your requests..."
        resultCount={filtered.length}
        statusOptions={[
          { value: "all", label: "All", count: allRequests.length },
          {
            value: "active",
            label: "Active",
            count: allRequests.filter((r) => ACTIVE_STATUSES.includes(r.status)).length,
          },
          {
            value: "offers_received",
            label: "Offers Received",
            count: allRequests.filter((r) => r.status === "offers_received").length,
          },
          {
            value: "completed",
            label: "Selected / Done",
            count: allRequests.filter((r) => r.status === "selected" || r.status === "fulfilled").length,
          },
          {
            value: "cancelled",
            label: "Cancelled",
            count: allRequests.filter((r) => r.status === "cancelled" || r.status === "expired").length,
          },
        ]}
      />

      <DataTable
        caption="Customer purchase requests"
        rows={filtered}
        rowKey={(r) => r.id}
        emptyTitle={allRequests.length === 0 ? "No requests submitted" : "No matching requests"}
        emptyDescription={
          allRequests.length === 0
            ? "Create your first request to get matched with verified businesses."
            : "Try clearing your search or selecting a different status filter."
        }
        emptyAction={
          allRequests.length === 0 ? (
            <Link href="/app/customer/requests/new" className={buttonVariants({ variant: "primary" })}>
              Create Request
            </Link>
          ) : undefined
        }
        columns={[
          {
            key: "title",
            header: "Request",
            render: (req) => (
              <Link
                href={`/app/customer/requests/${req.id}`}
                className="font-medium text-[var(--text-primary)] hover:text-[#DC2626] dark:hover:text-[#F87171]"
              >
                {req.title}
              </Link>
            ),
          },
          {
            key: "type",
            header: "Type",
            render: (req) => (
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {formatStatusLabel(req.request_type)}
              </span>
            ),
          },
          {
            key: "budget",
            header: "Max Budget",
            align: "right",
            render: (req) => (
              <span className="tabular-nums text-[var(--text-secondary)]">
                {formatUGX(req.budget_max_ugx)}
              </span>
            ),
          },
          {
            key: "created",
            header: "Submitted",
            render: (req) => (
              <span className="text-xs text-[var(--text-muted)]">{formatDate(req.created_at)}</span>
            ),
          },
          {
            key: "status",
            header: "Status",
            align: "right",
            render: (req) => {
              const meta = getRequestStatusMeta(req.status);
              return <Badge tone={meta.tone}>{meta.label}</Badge>;
            },
          },
        ]}
      />
    </div>
  );
}
