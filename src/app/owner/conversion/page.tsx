import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";

export default async function OwnerConversionPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();

  const [{ count: reqs }, { count: leads }, { count: quotes }, { count: sales }] =
    await Promise.all([
      admin.from("purchase_requests").select("id", { count: "exact", head: true }),
      admin.from("leads").select("id", { count: "exact", head: true }),
      admin.from("quotations").select("id", { count: "exact", head: true }),
      admin.from("transaction_outcomes").select("id", { count: "exact", head: true }).eq("status", "confirmed_sale"),
    ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Conversion Funnel</h1>
      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { label: "Requests", value: reqs ?? 0 },
          { label: "Leads Delivered", value: leads ?? 0 },
          { label: "Quotations Sent", value: quotes ?? 0 },
          { label: "Confirmed Sales", value: sales ?? 0 },
        ].map((step) => (
          <Card key={step.label}>
            <CardContent className="p-5">
              <p className="text-xs text-[var(--text-muted)]">{step.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{step.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
