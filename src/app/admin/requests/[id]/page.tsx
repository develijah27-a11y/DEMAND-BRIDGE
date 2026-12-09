import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { runMatchingForRequest } from "@/modules/matching/runner";
import { revalidatePath } from "next/cache";

export default async function AdminRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();

  const [{ data: req }, { data: matches }] = await Promise.all([
    admin.from("purchase_requests").select("*").eq("id", id).single(),
    admin.from("matches").select("*, businesses(name)").eq("request_id", id).order("score", { ascending: false }),
  ]);

  if (!req) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{req.title}</CardTitle>
          <Badge>{req.status}</Badge>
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
              className="rounded-md bg-[#14532D] px-3 py-1.5 text-xs font-medium text-white dark:bg-emerald-600"
            >
              Run / Re-run Matching Engine
            </button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Matching Audit ({(matches ?? []).length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {(matches ?? []).map((m) => {
            const biz = m.businesses as { name?: string } | null;
            return (
              <div key={m.id} className="flex items-center justify-between border-b border-[var(--border-subtle)] py-2">
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">{biz?.name}</p>
                  <p className="text-[var(--text-muted)]">{(m.match_reasons ?? []).join(" · ")}</p>
                </div>
                <Badge tone="success">Score: {m.score}</Badge>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
