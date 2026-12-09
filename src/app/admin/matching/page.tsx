import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";

export default async function AdminMatchingPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("matches")
    .select("id, score, match_reasons, businesses(name), purchase_requests(title)")
    .order("created_at", { ascending: false })
    .limit(50);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Matching Monitor</h1>
      {list.length === 0 ? (
        <EmptyState title="No matches generated yet" description="Matching audit logs appear here." />
      ) : (
        <div className="space-y-2">
          {list.map((m) => {
            const biz = m.businesses as { name?: string } | null;
            const req = m.purchase_requests as { title?: string } | null;
            return (
              <Card key={m.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {req?.title} → {biz?.name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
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
  );
}
