import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { formatDate } from "@/lib/utils";

export default async function MerchantLeadsPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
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

  const list = leads ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Sales Pipeline
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Track every customer order step-by-step: Accept Order → Send Price Quote → Contact Customer → Mark Won or Lost Sale.
        </p>
      </div>

      <DataTable
        caption="Merchant lead pipeline"
        rows={list}
        rowKey={(l) => l.id}
        emptyTitle="No leads in pipeline"
        emptyDescription="Accepted opportunities move here so you can quote, contact, and track won/lost outcomes."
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
                  className="font-medium text-[var(--text-primary)] hover:text-[#356AE6] dark:hover:text-[#8FB0FF]"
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
              return (
                <Badge tone={urg === "urgent" || urg === "high" ? "warning" : "neutral"}>
                  {urg}
                </Badge>
              );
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
            render: (l) => (
              <Badge
                tone={
                  l.status === "won"
                    ? "success"
                    : l.status === "lost" || l.status === "declined"
                      ? "danger"
                      : "info"
                }
              >
                {l.status.replace(/_/g, " ")}
              </Badge>
            ),
          },
        ]}
      />
    </div>
  );
}
