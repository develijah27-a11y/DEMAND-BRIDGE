import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { toggleUserActiveAction } from "@/modules/admin/actions";
import { formatDate } from "@/lib/utils";

export default async function AdminCustomersPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("*")
    .in("role", ["customer", "merchant"])
    .order("created_at", { ascending: false })
    .limit(150);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Users &amp; Customers
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Inspect user details, verification status, activity, and manage account access.
        </p>
      </div>

      <DataTable
        caption="Registered users"
        rows={list}
        rowKey={(c) => c.id}
        emptyTitle="No users registered"
        emptyDescription="Customer and merchant accounts appear here."
        columns={[
          {
            key: "name",
            header: "User",
            render: (c) => (
              <Link href={`/admin/customers/${c.id}`} className="block group">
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
                {c.role}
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
              <div className="flex items-center justify-end gap-2">
                <Link
                  href={`/admin/customers/${c.id}`}
                  className="rounded-md border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium text-[#DC2626] hover:bg-[var(--bg-subtle)] dark:text-[#F87171]"
                >
                  Details
                </Link>
                <form
                  action={async () => {
                    "use server";
                    await toggleUserActiveAction({ profileId: c.id, isActive: !c.is_active });
                  }}
                >
                  <button
                    type="submit"
                    className="rounded-md border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    {c.is_active ? "Deactivate" : "Activate"}
                  </button>
                </form>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
