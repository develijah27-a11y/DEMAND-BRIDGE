import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function AdminMatchingPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();

  const [{ data: matches }, { data: unfulfilled }] = await Promise.all([
    admin
      .from("matches")
      .select("id, score, match_reasons, businesses(name), purchase_requests(title)")
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("purchase_requests")
      .select("id, title, budget_max_ugx, created_at, categories:category_id(name), locations(name)")
      .eq("status", "no_available_suppliers")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const matchList = matches ?? [];
  const unfulfilledList = unfulfilled ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        title="Matching & Coverage Monitor"
        description="Resolve unfulfilled demand gaps and audit automated supplier matches."
      />

      {/* Unfulfilled Demand / Coverage Gaps */}
      <Card className={unfulfilledList.length > 0 ? "border-amber-500/40" : ""}>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>Unfulfilled Demand Queue ({unfulfilledList.length})</CardTitle>
          {unfulfilledList.length > 0 ? <Badge tone="warning">Needs Sourcing</Badge> : null}
        </CardHeader>
        <CardContent>
          {unfulfilledList.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">
              No unfulfilled requests awaiting supplier sourcing right now.
            </p>
          ) : (
            <div className="space-y-2.5">
              {unfulfilledList.map((req) => {
                const cat = Array.isArray(req.categories) ? req.categories[0] : req.categories;
                const loc = Array.isArray(req.locations) ? req.locations[0] : req.locations;
                return (
                  <Link
                    key={req.id}
                    href={`/admin/requests/${req.id}`}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/[0.04] p-3.5 transition-colors hover:border-amber-500/60 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">{req.title}</p>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {(cat as { name?: string } | null)?.name ?? "Category"} ·{" "}
                        {(loc as { name?: string } | null)?.name ?? "District"} · Budget:{" "}
                        <span className="tabular-nums">{formatUGX(req.budget_max_ugx)}</span> · {formatDate(req.created_at)}
                      </p>
                    </div>
                    <Badge tone="warning">Source Suppliers →</Badge>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Matches */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">Recent Matches</h2>
        {matchList.length === 0 ? (
          <EmptyState title="No matches generated yet" description="Matching audit logs appear here." />
        ) : (
          <div className="space-y-2">
            {matchList.map((m) => {
              const biz = Array.isArray(m.businesses) ? m.businesses[0] : m.businesses;
              const req = Array.isArray(m.purchase_requests)
                ? m.purchase_requests[0]
                : m.purchase_requests;
              return (
                <Card key={m.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {(req as { title?: string } | null)?.title} →{" "}
                        {(biz as { name?: string } | null)?.name}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {(m.match_reasons ?? []).join(" · ")}
                      </p>
                    </div>
                    <Badge tone="success">Score {m.score}</Badge>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
