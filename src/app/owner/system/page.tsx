import { requireRole } from "@/modules/auth/session";
import { isSupabaseConfigured } from "@/lib/env";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default async function OwnerSystemPage() {
  await requireRole(["owner"]);
  const dbConfigured = isSupabaseConfigured();
  const emailConfigured = Boolean(process.env.RESEND_API_KEY);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">System Health</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <span className="text-sm font-medium">Supabase Database</span>
            <Badge tone={dbConfigured ? "success" : "danger"}>
              {dbConfigured ? "Configured" : "Not Configured"}
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <span className="text-sm font-medium">Email Provider (Resend)</span>
            <Badge tone={emailConfigured ? "success" : "warning"}>
              {emailConfigured ? "Configured" : "In-App Only"}
            </Badge>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
