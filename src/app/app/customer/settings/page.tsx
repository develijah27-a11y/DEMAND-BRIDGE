import { requireRole } from "@/modules/auth/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatStatusLabel } from "@/lib/status";

export default async function CustomerSettingsPage() {
  const auth = await requireRole(["customer", "admin", "owner"]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Privacy & Account Settings"
        description="How your contact information is protected across DemandBridge."
      />
      <Card>
        <CardHeader>
          <CardTitle>Contact Sharing &amp; Data Protection</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Your phone number and email are withheld from merchants unless you explicitly grant
            consent on a request or select a merchant&apos;s quotation.
          </p>
          <dl className="grid gap-3 rounded-lg bg-[var(--bg-subtle)]/60 p-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[var(--text-muted)]">Account Role</dt>
              <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {formatStatusLabel(auth.profile.role)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Account ID</dt>
              <dd className="mt-0.5 break-all font-mono text-[var(--text-primary)]">
                {auth.userId}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
