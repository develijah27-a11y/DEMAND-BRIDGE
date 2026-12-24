import { Database, Mail } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { isSupabaseConfigured } from "@/lib/env";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";

export default async function OwnerSystemPage() {
  await requireRole(["owner"]);
  const dbConfigured = isSupabaseConfigured();
  const emailConfigured = Boolean(process.env.RESEND_API_KEY);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="System Administration"
        description="Runtime status of core platform infrastructure integrations."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center justify-between gap-3 p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <Database className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">Supabase Database</p>
                <p className="text-xs text-[var(--text-muted)]">Auth, Postgres &amp; Storage</p>
              </div>
            </div>
            <Badge tone={dbConfigured ? "success" : "danger"}>
              {dbConfigured ? "Configured" : "Not Configured"}
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between gap-3 p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <Mail className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">Email Provider (Resend)</p>
                <p className="text-xs text-[var(--text-muted)]">Transactional delivery</p>
              </div>
            </div>
            <Badge tone={emailConfigured ? "success" : "warning"}>
              {emailConfigured ? "Configured" : "In-App Only"}
            </Badge>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
