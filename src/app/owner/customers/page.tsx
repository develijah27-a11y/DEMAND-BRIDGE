import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";

export default async function OwnerCustomersPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const [{ count: customers }, { count: requests }] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "customer"),
    admin.from("purchase_requests").select("id", { count: "exact", head: true }),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Customer Growth</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-[var(--text-muted)]">Registered Customers</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{customers ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-[var(--text-muted)]">Total Requests Submitted</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{requests ?? 0}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
