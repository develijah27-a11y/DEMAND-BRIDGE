import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { formatDate, formatUGX } from "@/lib/utils";
import type { PurchaseRequest } from "@/types/database";

export default async function CustomerRequestsPage() {
  const auth = await requireRole(["customer", "admin", "owner"]);
  const supabase = await createClient();

  const { data } = await supabase
    .from("purchase_requests")
    .select("*")
    .eq("customer_id", auth.userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  const requests = (data as PurchaseRequest[]) ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            My Requests
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Track matching progress, compare quotations, and manage active requests.
          </p>
        </div>
        <Link
          href="/app/customer/requests/new"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-[#DC2626] px-4 text-sm font-medium text-white hover:bg-[#B91C1C] dark:bg-[#EF4444]"
        >
          New Request
        </Link>
      </div>

      <DataTable
        caption="Customer purchase requests"
        rows={requests}
        rowKey={(r) => r.id}
        emptyTitle="No requests submitted"
        emptyDescription="Create your first request to get matched with verified businesses."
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
              <span className="text-xs uppercase text-[var(--text-muted)]">{req.request_type}</span>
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
            render: (req) => (
              <Badge
                tone={
                  req.status === "offers_received" || req.status === "fulfilled"
                    ? "success"
                    : req.status === "no_available_suppliers"
                      ? "warning"
                      : "info"
                }
              >
                {req.status.replace(/_/g, " ")}
              </Badge>
            ),
          },
        ]}
      />
    </div>
  );
}
