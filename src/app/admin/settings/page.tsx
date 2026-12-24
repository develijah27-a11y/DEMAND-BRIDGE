import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonVariants } from "@/components/ui/Button";
import { formatStatusLabel } from "@/lib/status";

export default async function AdminSettingsPage() {
  const auth = await requireRole(["admin", "owner"]);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="System Settings"
        description="Current administrator session and access boundaries."
      />
      <Card>
        <CardHeader>
          <CardTitle>Administrator Session</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-[var(--text-muted)]">Signed In As</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{auth.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[var(--text-muted)]">Access Role</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                {formatStatusLabel(auth.profile.role)}
              </dd>
            </div>
          </dl>
          <p className="border-t border-[var(--border-subtle)] pt-4 text-sm text-[var(--text-secondary)]">
            Financial controls, subscription pricing, and team permission settings are managed in the
            Owner Console to preserve role separation.
          </p>
          {auth.profile.role === "owner" ? (
            <Link href="/owner" className={buttonVariants({ variant: "secondary", size: "sm" })}>
              Open Executive Console
            </Link>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
