import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";

export default async function AdminBusinessesPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("businesses")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Businesses</h1>
      {list.length === 0 ? (
        <EmptyState title="No businesses registered" description="Registered merchants appear here." />
      ) : (
        <div className="space-y-2">
          {list.map((b) => (
            <Link key={b.id} href={`/admin/businesses/${b.id}`} className="block">
              <Card className="hover:border-emerald-700/40">
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{b.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">{b.business_email} · {b.primary_phone}</p>
                  </div>
                  <div className="flex gap-2">
                    <Badge tone={b.verification_status === "verified" ? "success" : "warning"}>
                      {b.verification_status}
                    </Badge>
                    <Badge>{b.status}</Badge>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
