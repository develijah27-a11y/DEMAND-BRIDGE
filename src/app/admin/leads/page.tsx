import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function AdminLeadsPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("leads")
    .select("id, request_id, status, lead_fee_ugx, created_at, businesses(name), purchase_requests(title)")
    .order("created_at", { ascending: false })
    .limit(100);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Leads Overview
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Track delivered leads, merchant acceptance, and conversion stages.
        </p>
      </div>

      <DataTable
        caption="Platform leads"
        rows={list}
        rowKey={(l) => l.id}
        emptyTitle="No leads yet"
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
                  className="font-medium text-[var(--text-primary)] hover:text-[#DC2626]"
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
            render: (l) => (
              <Badge tone={l.status === "won" ? "success" : l.status === "lost" || l.status === "declined" ? "danger" : "info"}>
                {l.status.replace(/_/g, " ")}
              </Badge>
            ),
          },
        ]}
      />
    </div>
  );
}
