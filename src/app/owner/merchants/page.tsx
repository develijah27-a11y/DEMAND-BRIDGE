import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";

export default async function OwnerMerchantsPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const [{ count: total }, { count: verified }, { count: active }] = await Promise.all([
    admin.from("businesses").select("id", { count: "exact", head: true }),
    admin.from("businesses").select("id", { count: "exact", head: true }).eq("verification_status", "verified"),
    admin.from("businesses").select("id", { count: "exact", head: true }).eq("status", "active"),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Merchant Growth</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total Registered", value: total ?? 0 },
          { label: "Verified Merchants", value: verified ?? 0 },
          { label: "Active Accepting Leads", value: active ?? 0 },
        ].map((k) => (
          <Card key={k.label}>
            <CardContent className="p-5">
              <p className="text-xs text-[var(--text-muted)]">{k.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{k.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
