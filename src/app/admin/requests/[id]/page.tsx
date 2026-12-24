import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { toActionError } from "@/lib/errors";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { Input, Select } from "@/components/ui/Input";
import { formatStatusLabel, getRequestStatusMeta } from "@/lib/status";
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

  const statusMeta = getRequestStatusMeta(req.status);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        backHref="/admin/requests"
        backLabel="Back to Customer Requests"
        title={req.title}
        description={`${formatStatusLabel(req.request_type)} · Budget: ${formatUGX(req.budget_max_ugx)} · ${formatDate(req.created_at)}`}
        badge={<Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>}
        actions={
          <ActionForm
            action={async () => {
              "use server";
              try {
                await runMatchingForRequest(req.id);
                revalidatePath(`/admin/requests/${req.id}`);
                return { ok: true as const, data: undefined };
              } catch (err) {
                return toActionError(err);
              }
            }}
            successTitle="Matching engine executed"
            successDescription="Updated supplier matches are now reflected below."
          >
            <ActionSubmitButton size="sm">Run / Re-run Matching</ActionSubmitButton>
          </ActionForm>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Request Details</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{req.description}</p>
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
            <ActionForm
              action={async (formData: FormData) => {
                "use server";
                return manualMatchOverrideAction({
                  requestId: req.id,
                  businessId: String(formData.get("business_id") || ""),
                  reason: String(formData.get("reason") || ""),
                });
              }}
              successTitle="Merchant assigned"
              successDescription="The manual assignment has been recorded in the audit log."
              resetOnSuccess
              className="grid gap-3 sm:grid-cols-3"
            >
              <Select name="business_id" required>
                {(activeBusinesses ?? []).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
              <Input name="reason" required placeholder="Reason for manual assignment..." />
              <ActionSubmitButton variant="secondary" size="md">
                Assign Merchant
              </ActionSubmitButton>
            </ActionForm>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Matching Audit ({(matches ?? []).length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-[var(--border-subtle)] text-xs">
          {(matches ?? []).length === 0 ? (
            <p className="py-2 text-[var(--text-muted)]">No businesses matched yet.</p>
          ) : (
            (matches ?? []).map((m) => {
              const biz = Array.isArray(m.businesses) ? m.businesses[0] : m.businesses;
              return (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {(biz as { name?: string } | null)?.name}
                      {m.is_manual_override ? (
                        <span className="ml-2 text-xs font-normal text-amber-700 dark:text-amber-300">
                          (Manual Override)
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-[var(--text-muted)]">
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
