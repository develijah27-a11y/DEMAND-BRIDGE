import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";

export default async function AdminCustomersPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("*")
    .eq("role", "customer")
    .order("created_at", { ascending: false })
    .limit(50);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Customers</h1>
      {list.length === 0 ? (
        <EmptyState title="No customers registered" description="Customer accounts appear here." />
      ) : (
        <div className="space-y-2">
          {list.map((c) => (
            <Card key={c.id}>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{c.full_name || c.email}</p>
                  <p className="text-xs text-[var(--text-muted)]">{c.email} · {c.phone || "No phone"}</p>
                </div>
                <span className="text-xs text-[var(--text-muted)]">{formatDate(c.created_at)}</span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
