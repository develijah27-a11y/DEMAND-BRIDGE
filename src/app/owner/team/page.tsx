import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default async function OwnerTeamPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();
  const { data: admins } = await admin
    .from("profiles")
    .select("*")
    .in("role", ["admin", "owner"])
    .order("created_at", { ascending: true });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        Admin &amp; Owner Permissions
      </h1>
      <div className="space-y-2">
        {(admins ?? []).map((u) => (
          <Card key={u.id}>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-sm font-semibold">{u.full_name || u.email}</p>
                <p className="text-xs text-[var(--text-muted)]">{u.email}</p>
              </div>
              <Badge tone={u.role === "owner" ? "gold" : "info"}>{u.role}</Badge>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
