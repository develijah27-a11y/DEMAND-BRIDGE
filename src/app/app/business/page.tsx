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
              className="rounded-md bg-[#356AE6] px-4 py-2 text-sm font-medium text-white dark:bg-[#4B7FF0]"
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
      <div className="rounded-2xl bg-gradient-to-r from-[#111827] via-[#1E3A8A] to-[#2563EB] p-6 text-white shadow-[0_14px_34px_-12px_rgba(37,99,235,0.45)]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
              Merchant Business Hub
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">{business.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-medium text-white">
                Verification: {business.verification_status.replace(/_/g, " ")}
              </span>
              <span className="rounded-full bg-emerald-500/20 px-3 py-0.5 text-xs font-medium text-emerald-200">
                Status: {business.status}
              </span>
            </div>
          </div>
          <Link
            href="/app/business/opportunities"
            className="inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-[#F59E0B] px-5 text-sm font-semibold text-[#111827] shadow-md transition-colors hover:bg-[#FBBF24]"
          >
            View Customer Orders ({newOpps})
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "New Orders", value: newOpps, accent: "border-t-[#F59E0B]" },
          { label: "Active Sales", value: acceptedLeads, accent: "border-t-[#356AE6]" },
          { label: "Quotes Sent", value: quoteCount ?? 0, accent: "border-t-indigo-500" },
          { label: "Confirmed Sales", value: wonLeads, accent: "border-t-emerald-500" },
          { label: "Win Rate", value: conversionRate, accent: "border-t-teal-500" },
        ].map((kpi) => (
          <Card key={kpi.label} className={`border-t-2 ${kpi.accent}`}>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">{kpi.label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {kpi.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Leads</CardTitle>
          <Link href="/app/business/leads" className="text-xs font-medium text-[#356AE6] hover:underline dark:text-[#8FB0FF]">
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
