import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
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

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>{biz.name}</CardTitle>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {biz.business_email} · {biz.primary_phone}
            </p>
          </div>
          <div className="flex gap-2">
            <Badge tone={biz.verification_status === "verified" ? "success" : "warning"}>
              {biz.verification_status.replace(/_/g, " ")}
            </Badge>
            <Badge>{biz.status}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-[var(--text-secondary)]">
          <p>{biz.description}</p>
          <div className="grid gap-3 rounded-lg bg-[var(--bg-subtle)]/50 p-4 text-xs sm:grid-cols-2">
            <p><strong>Address:</strong> {biz.physical_address || "—"}</p>
            <p><strong>Documents Uploaded:</strong> {docs}</p>
            <p><strong>Categories:</strong> {cats.join(", ") || "None"}</p>
            <p>
              <strong>Service Areas:</strong>{" "}
              {biz.covers_all_uganda ? "All Uganda" : areas.join(", ") || "None"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {biz.verification_status !== "verified" ? (
              <form
                action={async () => {
                  "use server";
                  await verifyBusinessAction({ businessId: biz.id, decision: "verified" });
                }}
              >
                <button
                  type="submit"
                  className="rounded-lg bg-[#356AE6] px-4 py-2 text-xs font-medium text-white hover:bg-[#2656C9] dark:bg-[#4B7FF0]"
                >
                  Verify &amp; Activate
                </button>
              </form>
            ) : null}

            {biz.status !== "suspended" ? (
              <form
                action={async () => {
                  "use server";
                  await updateBusinessStatusAction({ businessId: biz.id, status: "suspended" });
                }}
              >
                <button
                  type="submit"
                  className="rounded-lg border border-red-300 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300"
                >
                  Suspend Business
                </button>
              </form>
            ) : (
              <form
                action={async () => {
                  "use server";
                  await updateBusinessStatusAction({ businessId: biz.id, status: "active" });
                }}
              >
                <button
                  type="submit"
                  className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
                >
                  Reactivate Business
                </button>
              </form>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
