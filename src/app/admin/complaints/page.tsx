import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";

export default async function AdminComplaintsPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("complaints")
    .select("*")
    .order("created_at", { ascending: false });

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Complaints &amp; Reports</h1>
      {list.length === 0 ? (
        <EmptyState title="No complaints" description="Reported issues or suspicious activity appear here." />
      ) : (
        <div className="space-y-2">
          {list.map((c) => (
            <Card key={c.id}>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{c.subject}</p>
                  <p className="text-xs text-[var(--text-secondary)]">{c.description}</p>
                </div>
                <Badge>{c.status}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
