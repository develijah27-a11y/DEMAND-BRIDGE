import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { runMatchingForRequest } from "@/modules/matching/runner";
import { manualMatchOverrideAction } from "@/modules/admin/actions";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function AdminRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();

  const [{ data: req }, { data: matches }, { data: activeBusinesses }] = await Promise.all([
    admin.from("purchase_requests").select("*").eq("id", id).single(),
    admin
      .from("matches")
      .select("*, businesses(name)")
      .eq("request_id", id)
      .order("score", { ascending: false }),
    admin
      .from("businesses")
      .select("id, name")
      .eq("status", "active")
      .eq("verification_status", "verified")
      .is("deleted_at", null)
      .order("name", { ascending: true }),
  ]);

  if (!req) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>{req.title}</CardTitle>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {req.request_type.toUpperCase()} · Budget: {formatUGX(req.budget_max_ugx)} ·{" "}
              {formatDate(req.created_at)}
            </p>
          </div>
          <Badge tone={req.status === "no_available_suppliers" ? "warning" : "info"}>
            {req.status.replace(/_/g, " ")}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">{req.description}</p>
          <form
            action={async () => {
              "use server";
              await runMatchingForRequest(req.id);
              revalidatePath(`/admin/requests/${req.id}`);
            }}
          >
            <button
              type="submit"
              className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] dark:bg-[#EF4444]"
            >
              Run / Re-run Matching Engine
            </button>
          </form>
        </CardContent>
      </Card>

      {/* Manual Matching Override */}
      <Card>
        <CardHeader>
          <CardTitle>Manual Supplier Assignment (Logged Override)</CardTitle>
        </CardHeader>
        <CardContent>
          {(activeBusinesses ?? []).length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No active verified businesses available to assign yet.
            </p>
          ) : (
            <form
              action={async (formData: FormData) => {
                "use server";
                await manualMatchOverrideAction({
                  requestId: req.id,
                  businessId: String(formData.get("business_id") || ""),
                  reason: String(formData.get("reason") || ""),
                });
              }}
              className="grid gap-3 sm:grid-cols-3"
            >
              <select
                name="business_id"
                required
                className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
              >
                {(activeBusinesses ?? []).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <input
                name="reason"
                required
                placeholder="Reason for manual assignment..."
                className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <button
                type="submit"
                className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Assign Merchant
              </button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Matching Audit ({(matches ?? []).length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {(matches ?? []).length === 0 ? (
            <p className="text-[var(--text-muted)]">No businesses matched yet.</p>
          ) : (
            (matches ?? []).map((m) => {
              const biz = Array.isArray(m.businesses) ? m.businesses[0] : m.businesses;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between border-b border-[var(--border-subtle)] py-2.5"
                >
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {(biz as { name?: string } | null)?.name}
                      {m.is_manual_override ? " (Manual Override)" : ""}
                    </p>
                    <p className="text-[var(--text-muted)]">
                      {(m.match_reasons ?? []).join(" · ")}
                    </p>
                  </div>
                  <Badge tone="success">Score: {m.score}</Badge>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
