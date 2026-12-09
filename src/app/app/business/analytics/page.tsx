import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

export default async function MerchantAnalyticsPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data: biz } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_profile_id", auth.userId)
    .maybeSingle();

  const { data: leads } = biz
    ? await supabase.from("leads").select("status").eq("business_id", biz.id)
    : { data: [] };

  const all = leads ?? [];
  const total = all.length;
  const accepted = all.filter((l) => ["accepted", "contacted", "quoted", "won"].includes(l.status)).length;
  const quoted = all.filter((l) => ["quoted", "won"].includes(l.status)).length;
  const won = all.filter((l) => l.status === "won").length;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Business Analytics</h1>
      {total === 0 ? (
        <EmptyState
          title="No lead activity yet"
          description="Real conversion metrics will populate automatically as your business receives and quotes leads."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-4">
          {[
            { label: "Total Leads", value: total },
            { label: "Acceptance Rate", value: `${Math.round((accepted / total) * 100)}%` },
            { label: "Quote Rate", value: `${Math.round((quoted / total) * 100)}%` },
            { label: "Win Rate", value: `${Math.round((won / total) * 100)}%` },
          ].map((m) => (
            <Card key={m.label}>
              <CardContent className="p-5">
                <p className="text-xs text-[var(--text-muted)]">{m.label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                  {m.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
