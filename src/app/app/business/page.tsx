import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Business } from "@/types/database";

export default async function MerchantDashboardPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data: business } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_profile_id", auth.userId)
    .is("deleted_at", null)
    .maybeSingle<Business>();

  if (!business) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
          Complete Your Business Onboarding
        </h1>
        <EmptyState
          title="No business profile registered yet"
          description="Set up your business profile, categories, and Uganda service areas to start receiving matched customer opportunities."
          action={
            <Link
              href="/app/business/profile"
              className="rounded-md bg-[#14532D] px-4 py-2 text-sm font-medium text-white dark:bg-emerald-600"
            >
              Create Business Profile
            </Link>
          }
        />
      </div>
    );
  }

  const [{ data: leads }, { count: quoteCount }] = await Promise.all([
    supabase
      .from("leads")
      .select("id, status, created_at, purchase_requests(title, urgency)")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("quotations")
      .select("id", { count: "exact", head: true })
      .eq("business_id", business.id),
  ]);

  const allLeads = leads ?? [];
  const newOpps = allLeads.filter((l) => l.status === "new").length;
  const acceptedLeads = allLeads.filter((l) => ["accepted", "contacted", "quoted"].includes(l.status)).length;
  const wonLeads = allLeads.filter((l) => l.status === "won").length;
  const conversionRate =
    allLeads.length > 0 ? `${Math.round((wonLeads / allLeads.length) * 100)}%` : "0%";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{business.name}</h1>
          <div className="mt-1 flex items-center gap-2">
            <Badge tone={business.verification_status === "verified" ? "success" : "warning"}>
              Verification: {business.verification_status.replace(/_/g, " ")}
            </Badge>
            <Badge>{business.status}</Badge>
          </div>
        </div>
        <Link
          href="/app/business/opportunities"
          className="rounded-md bg-[#14532D] px-4 py-2 text-sm font-medium text-white dark:bg-emerald-600"
        >
          View Opportunities ({newOpps})
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "New Opportunities", value: newOpps },
          { label: "Active Pipeline", value: acceptedLeads },
          { label: "Quotations Sent", value: quoteCount ?? 0 },
          { label: "Confirmed Sales", value: wonLeads },
          { label: "Conversion Rate", value: conversionRate },
        ].map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">{kpi.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                {kpi.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Leads</CardTitle>
          <Link href="/app/business/leads" className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400">
            Open pipeline →
          </Link>
        </CardHeader>
        <CardContent>
          {allLeads.length === 0 ? (
            <EmptyState
              title="No leads matched yet"
              description="Once your business is verified and active, matched customer requests will appear here."
            />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {allLeads.slice(0, 6).map((lead) => {
                const req = lead.purchase_requests as { title?: string; urgency?: string } | null;
                return (
                  <Link
                    key={lead.id}
                    href={`/app/business/leads/${lead.id}`}
                    className="flex items-center justify-between py-3 hover:bg-[var(--bg-subtle)]/50"
                  >
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {req?.title ?? "Customer Request"}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Urgency: {req?.urgency ?? "normal"}
                      </p>
                    </div>
                    <Badge tone={lead.status === "new" ? "gold" : "neutral"}>{lead.status}</Badge>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
