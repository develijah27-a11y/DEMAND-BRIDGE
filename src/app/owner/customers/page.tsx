import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";

export default async function OwnerCustomersPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const [{ count: customers }, { count: requests }] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "customer"),
    admin.from("purchase_requests").select("id", { count: "exact", head: true }),
  ]);

  const customerCount = customers ?? 0;
  const requestCount = requests ?? 0;
  const avgRequestsPerCustomer =
    customerCount > 0 ? (requestCount / customerCount).toFixed(1) : "0.0";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Customer Activity & Growth"
        description="Demand-side participation across registered buyers on DemandBridge."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Registered Customers" value={customerCount} />
        <StatCard label="Total Requests Submitted" value={requestCount} tone="brand" />
        <StatCard label="Avg Requests / Customer" value={avgRequestsPerCustomer} />
      </div>
    </div>
  );
}
