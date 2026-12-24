import { requireRole } from "@/modules/auth/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatStatusLabel } from "@/lib/status";

export default async function MerchantSettingsPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Account Settings"
        description="Your merchant login details and role permissions."
      />
      <Card>
        <CardHeader>
          <CardTitle>Merchant Account</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-[var(--text-muted)]">Email Address</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{auth.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[var(--text-muted)]">Account Role</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                {formatStatusLabel(auth.profile.role)}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
