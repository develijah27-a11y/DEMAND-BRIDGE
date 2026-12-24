import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterToolbar } from "@/components/ui/FilterToolbar";
import { getBusinessStatusMeta, getVerificationStatusMeta } from "@/lib/status";
import { formatDate } from "@/lib/utils";

export default async function AdminBusinessesPage({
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
    .from("businesses")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(150);

  const all = data ?? [];
  const query = (q ?? "").trim().toLowerCase();
  const statusFilter = status ?? "all";

  const filtered = all.filter((b) => {
    const matchesQuery =
      !query ||
      b.name.toLowerCase().includes(query) ||
      (b.business_email ?? "").toLowerCase().includes(query) ||
      (b.primary_phone ?? "").toLowerCase().includes(query);
    if (!matchesQuery) return false;
    if (statusFilter === "verified") return b.verification_status === "verified";
    if (statusFilter === "pending") return b.verification_status === "pending_review" || b.verification_status === "unverified";
    if (statusFilter === "rejected") return b.verification_status === "rejected";
    if (statusFilter === "suspended") return b.status === "suspended";
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Businesses"
        description="Inspect merchant profiles, verification status, and account health."
      />

      <FilterToolbar
        basePath="/admin/businesses"
        initialQuery={q ?? ""}
        initialStatus={statusFilter}
        searchPlaceholder="Search by business name, email, or phone..."
        resultCount={filtered.length}
        statusOptions={[
          { value: "all", label: "All", count: all.length },
          { value: "verified", label: "Verified", count: all.filter((b) => b.verification_status === "verified").length },
          {
            value: "pending",
            label: "Pending Review",
            count: all.filter((b) => ["pending_review", "unverified"].includes(b.verification_status)).length,
          },
          { value: "rejected", label: "Needs Changes", count: all.filter((b) => b.verification_status === "rejected").length },
          { value: "suspended", label: "Suspended", count: all.filter((b) => b.status === "suspended").length },
        ]}
      />

      <DataTable
        caption="Registered businesses"
        rows={filtered}
        rowKey={(b) => b.id}
        emptyTitle={all.length === 0 ? "No businesses registered" : "No matching businesses"}
        emptyDescription={
          all.length === 0
            ? "Registered merchants appear here."
            : "Try adjusting your search or status filter."
        }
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
            render: (b) => {
              const meta = getVerificationStatusMeta(b.verification_status);
              return <Badge tone={meta.tone}>{meta.label}</Badge>;
            },
          },
          {
            key: "status",
            header: "Status",
            align: "right",
            render: (b) => {
              const meta = getBusinessStatusMeta(b.status);
              return <Badge tone={meta.tone}>{meta.label}</Badge>;
            },
          },
        ]}
      />
    </div>
  );
}
