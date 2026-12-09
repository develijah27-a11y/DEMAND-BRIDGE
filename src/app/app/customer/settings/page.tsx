import { requireRole } from "@/modules/auth/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

export default async function CustomerSettingsPage() {
  const auth = await requireRole(["customer", "admin", "owner"]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        Privacy &amp; Account Settings
      </h1>
      <Card>
        <CardHeader>
          <CardTitle>Contact Sharing &amp; Data Protection</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-[var(--text-secondary)]">
          <p>
            Your phone number and email are withheld from merchants unless you explicitly grant
            consent on a request or select a merchant&apos;s quotation.
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Account ID: {auth.userId} · Role: {auth.profile.role}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
