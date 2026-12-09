import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { verifyBusinessAction } from "@/modules/admin/actions";

export default async function AdminBusinessDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data: biz } = await admin.from("businesses").select("*").eq("id", id).single();

  if (!biz) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{biz.name}</CardTitle>
          <Badge tone={biz.verification_status === "verified" ? "success" : "warning"}>
            {biz.verification_status}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-[var(--text-secondary)]">
          <p>{biz.description}</p>
          <p>Email: {biz.business_email} · Phone: {biz.primary_phone}</p>
          <p>Address: {biz.physical_address}</p>
          <div className="flex gap-2 pt-2">
            <form
              action={async () => {
                "use server";
                await verifyBusinessAction({ businessId: biz.id, decision: "verified" });
              }}
            >
              <button
                type="submit"
                className="rounded-md bg-[#14532D] px-3 py-1.5 text-xs font-medium text-white dark:bg-emerald-600"
              >
                Verify &amp; Activate
              </button>
            </form>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
