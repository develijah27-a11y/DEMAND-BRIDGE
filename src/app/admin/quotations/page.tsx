import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function AdminQuotationsPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("quotations")
    .select("id, request_id, title, total_ugx, status, valid_until, businesses(name)")
    .order("created_at", { ascending: false })
    .limit(100);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Quotations
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Review merchant quotations submitted across customer requests.
        </p>
      </div>

      <DataTable
        caption="Submitted quotations"
        rows={list}
        rowKey={(q) => q.id}
        emptyTitle="No quotations yet"
        emptyDescription="Merchant quotations appear here."
        columns={[
          {
            key: "title",
            header: "Quotation",
            render: (q) => (
              <Link
                href={`/admin/requests/${q.request_id}`}
                className="font-medium text-[var(--text-primary)] hover:text-[#DC2626]"
              >
                {q.title}
              </Link>
            ),
          },
          {
            key: "business",
            header: "Merchant",
            render: (q) => {
              const biz = Array.isArray(q.businesses) ? q.businesses[0] : q.businesses;
              return <span className="text-xs text-[var(--text-secondary)]">{(biz as { name?: string } | null)?.name ?? "—"}</span>;
            },
          },
          {
            key: "total",
            header: "Total",
            align: "right",
            render: (q) => <span className="font-semibold tabular-nums">{formatUGX(q.total_ugx)}</span>,
          },
          {
            key: "valid",
            header: "Valid Until",
            render: (q) => <span className="text-xs text-[var(--text-muted)]">{formatDate(q.valid_until)}</span>,
          },
          {
            key: "status",
            header: "Status",
            align: "right",
            render: (q) => (
              <Badge tone={q.status === "selected" ? "success" : q.status === "rejected" ? "danger" : "info"}>
                {q.status}
              </Badge>
            ),
          },
        ]}
      />
    </div>
  );
}
