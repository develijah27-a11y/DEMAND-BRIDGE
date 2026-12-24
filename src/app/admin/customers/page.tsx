import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterToolbar } from "@/components/ui/FilterToolbar";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { buttonVariants } from "@/components/ui/Button";
import { formatStatusLabel } from "@/lib/status";
import { toggleUserActiveAction } from "@/modules/admin/actions";
import { formatDate } from "@/lib/utils";

export default async function AdminCustomersPage({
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
    .from("profiles")
    .select("*")
    .in("role", ["customer", "merchant"])
    .order("created_at", { ascending: false })
    .limit(150);

  const all = data ?? [];
  const query = (q ?? "").trim().toLowerCase();
  const statusFilter = status ?? "all";

  const filtered = all.filter((c) => {
    const matchesQuery =
      !query ||
      (c.full_name ?? "").toLowerCase().includes(query) ||
      (c.email ?? "").toLowerCase().includes(query) ||
      (c.phone ?? "").toLowerCase().includes(query);
    if (!matchesQuery) return false;
    if (statusFilter === "customer") return c.role === "customer";
    if (statusFilter === "merchant") return c.role === "merchant";
    if (statusFilter === "deactivated") return !c.is_active;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Users & Customers"
        description="Inspect user details, verification status, activity, and manage account access."
      />

      <FilterToolbar
        basePath="/admin/customers"
        initialQuery={q ?? ""}
        initialStatus={statusFilter}
        searchPlaceholder="Search by name, email, or phone..."
        resultCount={filtered.length}
        statusOptions={[
          { value: "all", label: "All", count: all.length },
          { value: "customer", label: "Customers", count: all.filter((c) => c.role === "customer").length },
          { value: "merchant", label: "Merchants", count: all.filter((c) => c.role === "merchant").length },
          { value: "deactivated", label: "Deactivated", count: all.filter((c) => !c.is_active).length },
        ]}
      />

      <DataTable
        caption="Registered users"
        rows={filtered}
        rowKey={(c) => c.id}
        emptyTitle={all.length === 0 ? "No users registered" : "No matching users"}
        emptyDescription={
          all.length === 0
            ? "Customer and merchant accounts appear here."
            : "Try adjusting your search or filter."
        }
        columns={[
          {
            key: "name",
            header: "User",
            render: (c) => (
              <Link href={`/admin/customers/${c.id}`} className="group block">
                <p className="font-medium text-[var(--text-primary)] group-hover:text-[#DC2626] dark:group-hover:text-[#F87171]">
                  {c.full_name || "Unnamed User"}
                </p>
                <p className="text-xs text-[var(--text-muted)]">{c.email}</p>
              </Link>
            ),
          },
          {
            key: "role",
            header: "Role",
            render: (c) => (
              <Badge tone={c.role === "merchant" ? "gold" : "neutral"}>
                {formatStatusLabel(c.role)}
              </Badge>
            ),
          },
          {
            key: "phone",
            header: "Phone",
            render: (c) => <span className="text-xs text-[var(--text-secondary)]">{c.phone || "—"}</span>,
          },
          {
            key: "joined",
            header: "Joined",
            render: (c) => <span className="text-xs text-[var(--text-muted)]">{formatDate(c.created_at)}</span>,
          },
          {
            key: "status",
            header: "Status",
            render: (c) => (
              <Badge tone={c.is_active ? "success" : "danger"}>
                {c.is_active ? "Active" : "Deactivated"}
              </Badge>
            ),
          },
          {
            key: "action",
            header: "Action",
            align: "right",
            render: (c) => (
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Link
                  href={`/admin/customers/${c.id}`}
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  Details
                </Link>
                <ActionForm
                  action={async () => {
                    "use server";
                    return toggleUserActiveAction({ profileId: c.id, isActive: !c.is_active });
                  }}
                  successTitle={c.is_active ? "Account deactivated" : "Account activated"}
                  confirmTitle={c.is_active ? `Deactivate ${c.full_name || c.email}?` : undefined}
                  confirmMessage={
                    c.is_active
                      ? "The user will lose access until their account is reactivated."
                      : undefined
                  }
                  confirmLabel="Deactivate"
                  confirmVariant="danger"
                >
                  <ActionSubmitButton variant="outline" size="sm">
                    {c.is_active ? "Deactivate" : "Activate"}
                  </ActionSubmitButton>
                </ActionForm>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
