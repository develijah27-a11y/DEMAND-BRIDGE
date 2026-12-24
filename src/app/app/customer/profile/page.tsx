import { requireRole } from "@/modules/auth/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

export default async function CustomerProfilePage() {
  const auth = await requireRole(["customer", "admin", "owner"]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="My Profile"
        description="Your DemandBridge buyer account details."
      />
      <Card>
        <CardHeader>
          <CardTitle>Account Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-[var(--text-muted)]">Full Name</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                {auth.profile.full_name || "Not set"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[var(--text-muted)]">Phone Number</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                {auth.profile.phone || "Not set"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-[var(--text-muted)]">Email Address</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{auth.email}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
