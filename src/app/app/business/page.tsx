import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonVariants } from "@/components/ui/Button";
import {
  getBusinessStatusMeta,
  getLeadStatusMeta,
  getUrgencyMeta,
  getVerificationStatusMeta,
} from "@/lib/status";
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
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Complete Your Business Onboarding
        </h1>
        <EmptyState
          title="No business profile registered yet"
          description="Set up your business profile, categories, and Uganda service areas to start receiving matched customer requests."
          action={
            <Link href="/app/business/profile" className={buttonVariants({ variant: "primary" })}>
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
  const acceptedLeads = allLeads.filter((l) =>
    ["accepted", "reviewing", "preparing_quote", "contacted", "quoted", "customer_reviewing", "follow_up_required"].includes(l.status)
  ).length;
  const wonLeads = allLeads.filter((l) => l.status === "won").length;
  const conversionRate =
    allLeads.length > 0 ? `${Math.round((wonLeads / allLeads.length) * 100)}%` : "0%";

  const verifMeta = getVerificationStatusMeta(business.verification_status);
  const bizMeta = getBusinessStatusMeta(business.status);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl border border-[#27272A] bg-[#111827] p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-red-300">
              Merchant Business Hub
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">{business.name}</h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-white/12 px-2.5 py-0.5 text-xs font-medium text-white">
                Verification: {verifMeta.label}
              </span>
              <span
                className={
                  business.status === "active"
                    ? "rounded-md bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-200"
                    : "rounded-md bg-amber-500/20 px-2.5 py-0.5 text-xs font-medium text-amber-200"
                }
              >
                Status: {bizMeta.label}
              </span>
            </div>
          </div>
          <Link
            href="/app/business/opportunities"
            className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-[#DC2626] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C]"
          >
            Review Incoming Requests ({newOpps})
          </Link>
        </div>
      </div>

      {business.verification_status !== "verified" ? (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/[0.06] p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {business.verification_status === "rejected"
                  ? "Verification requires updates"
                  : "Complete business verification to receive matched requests"}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Upload your registration certificate, trading license, or TIN so our team can approve your account.
              </p>
            </div>
          </div>
          <Link
            href="/app/business/verification"
            className={buttonVariants({ variant: "secondary", size: "sm", className: "shrink-0" })}
          >
            Open Verification
          </Link>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="New Requests"
          value={newOpps}
          href="/app/business/opportunities"
          tone={newOpps > 0 ? "attention" : "default"}
        />
        <StatCard
          label="Active Pipeline"
          value={acceptedLeads}
          href="/app/business/leads"
          tone="brand"
        />
        <StatCard
          label="Quotes Sent"
          value={quoteCount ?? 0}
          href="/app/business/quotations"
        />
        <StatCard
          label="Confirmed Sales"
          value={wonLeads}
          href="/app/business/orders"
        />
        <StatCard
          label="Win Rate"
          value={conversionRate}
          href="/app/business/analytics"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>Recent Leads</CardTitle>
          <Link
            href="/app/business/leads"
            className="text-xs font-medium text-[#DC2626] hover:underline dark:text-[#F87171]"
          >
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
                const req = (Array.isArray(lead.purchase_requests)
                  ? lead.purchase_requests[0]
                  : lead.purchase_requests) as { title?: string; urgency?: string } | null;
                const leadMeta = getLeadStatusMeta(lead.status);
                const urgMeta = getUrgencyMeta(req?.urgency);
                return (
                  <Link
                    key={lead.id}
                    href={
                      lead.status === "new"
                        ? `/app/business/opportunities/${lead.id}`
                        : `/app/business/leads/${lead.id}`
                    }
                    className="flex flex-col justify-between gap-2 py-3.5 transition-colors hover:bg-[var(--bg-subtle)]/50 sm:flex-row sm:items-center sm:rounded-lg sm:px-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {req?.title ?? "Customer Request"}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        Urgency: {urgMeta.label}
                      </p>
                    </div>
                    <Badge tone={leadMeta.tone}>{leadMeta.label}</Badge>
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
