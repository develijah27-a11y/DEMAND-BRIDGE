import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";

export default async function OwnerMerchantsPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const [{ count: total }, { count: verified }, { count: active }] = await Promise.all([
    admin.from("businesses").select("id", { count: "exact", head: true }),
    admin.from("businesses").select("id", { count: "exact", head: true }).eq("verification_status", "verified"),
    admin.from("businesses").select("id", { count: "exact", head: true }).eq("status", "active"),
  ]);

  const totalCount = total ?? 0;
  const verifiedCount = verified ?? 0;
  const activeCount = active ?? 0;
  const verifiedRate = totalCount > 0 ? `${Math.round((verifiedCount / totalCount) * 100)}%` : "0%";
  const activeRate = totalCount > 0 ? `${Math.round((activeCount / totalCount) * 100)}%` : "0%";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Merchant Performance & Growth"
        description="Executive snapshot of registered, verified, and active supplying businesses."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total Registered" value={totalCount} hint="All merchant accounts" />
        <StatCard label="Verified Merchants" value={verifiedCount} hint={`${verifiedRate} of total registered`} tone="brand" />
        <StatCard label="Active Accepting Leads" value={activeCount} hint={`${activeRate} active rate`} />
      </div>
    </div>
  );
}
