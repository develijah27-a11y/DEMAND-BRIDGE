import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { getBusinessStatusMeta, getVerificationStatusMeta } from "@/lib/status";
import { updateBusinessStatusAction, verifyBusinessAction } from "@/modules/admin/actions";

export default async function AdminBusinessDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data: biz } = await admin
    .from("businesses")
    .select(
      "*, business_categories(categories(name)), business_service_areas(locations(name)), business_capabilities(title, capability_type)"
    )
    .eq("id", id)
    .single();

  if (!biz) notFound();

  const cats = ((biz.business_categories as Array<{ categories: { name: string } | null }>) ?? [])
    .map((c) => c.categories?.name)
    .filter(Boolean);
  const areas = ((biz.business_service_areas as Array<{ locations: { name: string } | null }>) ?? [])
    .map((a) => a.locations?.name)
    .filter(Boolean);
  const docs = Array.isArray(biz.verification_documents) ? biz.verification_documents.length : 0;

  const verifMeta = getVerificationStatusMeta(biz.verification_status);
  const statusMeta = getBusinessStatusMeta(biz.status);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        backHref="/admin/businesses"
        backLabel="Back to Businesses"
        title={biz.name}
        description={`${biz.business_email || "No email"} · ${biz.primary_phone || "No phone"}`}
        badge={
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={verifMeta.tone}>{verifMeta.label}</Badge>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          </div>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {biz.verification_status !== "verified" ? (
              <ActionForm
                action={async () => {
                  "use server";
                  return verifyBusinessAction({ businessId: biz.id, decision: "verified" });
                }}
                successTitle="Business verified & activated"
              >
                <ActionSubmitButton size="sm">Verify &amp; Activate</ActionSubmitButton>
              </ActionForm>
            ) : null}

            {biz.status !== "suspended" ? (
              <ActionForm
                action={async () => {
                  "use server";
                  return updateBusinessStatusAction({ businessId: biz.id, status: "suspended" });
                }}
                successTitle="Business suspended"
                confirmTitle={`Suspend ${biz.name}?`}
                confirmMessage="Suspended businesses stop receiving new customer requests until reactivated."
                confirmLabel="Suspend Business"
                confirmVariant="danger"
              >
                <ActionSubmitButton variant="outline" size="sm">
                  Suspend Business
                </ActionSubmitButton>
              </ActionForm>
            ) : (
              <ActionForm
                action={async () => {
                  "use server";
                  return updateBusinessStatusAction({ businessId: biz.id, status: "active" });
                }}
                successTitle="Business reactivated"
              >
                <ActionSubmitButton variant="secondary" size="sm">
                  Reactivate Business
                </ActionSubmitButton>
              </ActionForm>
            )}
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Business Overview</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-[var(--text-secondary)]">
          <p className="leading-relaxed">{biz.description}</p>
          <dl className="grid gap-4 rounded-xl bg-[var(--bg-subtle)]/60 p-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[var(--text-muted)]">Physical Address</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{biz.physical_address || "—"}</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Verification Documents</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-[var(--text-primary)]">{docs} uploaded</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Categories</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{cats.join(", ") || "None"}</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Service Areas</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                {biz.covers_all_uganda ? "All Uganda" : areas.join(", ") || "None"}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
