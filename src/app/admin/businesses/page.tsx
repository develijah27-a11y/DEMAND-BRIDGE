import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { formatDate } from "@/lib/utils";

export default async function AdminBusinessesPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("businesses")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Businesses
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Inspect merchant profiles, verification status, and account health.
        </p>
      </div>

      <DataTable
        caption="Registered businesses"
        rows={list}
        rowKey={(b) => b.id}
        emptyTitle="No businesses registered"
        emptyDescription="Registered merchants appear here."
        columns={[
          {
            key: "name",
            header: "Business",
            render: (b) => (
              <Link
                href={`/admin/businesses/${b.id}`}
                className="font-medium text-[var(--text-primary)] hover:text-[#DC2626] dark:hover:text-[#F87171]"
              >
                {b.name}
              </Link>
            ),
          },
          {
            key: "contact",
            header: "Contact",
            render: (b) => (
              <span className="text-xs text-[var(--text-muted)]">
                {b.business_email || "—"} · {b.primary_phone || "—"}
              </span>
            ),
          },
          {
            key: "created",
            header: "Registered",
            render: (b) => <span className="text-xs text-[var(--text-muted)]">{formatDate(b.created_at)}</span>,
          },
          {
            key: "verification",
            header: "Verification",
            render: (b) => (
              <Badge tone={b.verification_status === "verified" ? "success" : "warning"}>
                {b.verification_status.replace(/_/g, " ")}
              </Badge>
            ),
          },
          {
            key: "status",
            header: "Status",
            align: "right",
            render: (b) => (
              <Badge tone={b.status === "active" ? "info" : b.status === "suspended" ? "danger" : "neutral"}>
                {b.status}
              </Badge>
            ),
          },
        ]}
      />
    </div>
  );
}
