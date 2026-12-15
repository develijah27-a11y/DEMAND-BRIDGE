import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function AdminRequestsPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("purchase_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Customer Requests
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Inspect incoming demand, matching scores, and unfulfilled sourcing gaps.
        </p>
      </div>

      <DataTable
        caption="All customer requests"
        rows={list}
        rowKey={(r) => r.id}
        emptyTitle="No requests yet"
        emptyDescription="Submitted requests appear here."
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
              <span className="text-xs uppercase text-[var(--text-muted)]">{r.request_type}</span>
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
            render: (r) => (
              <Badge tone={r.status === "no_available_suppliers" ? "warning" : "info"}>
                {r.status.replace(/_/g, " ")}
              </Badge>
            ),
          },
        ]}
      />
    </div>
  );
}
