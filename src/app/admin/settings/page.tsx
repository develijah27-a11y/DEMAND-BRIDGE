import { requireRole } from "@/modules/auth/session";
import { Card, CardContent } from "@/components/ui/Card";

export default async function AdminSettingsPage() {
  const auth = await requireRole(["admin", "owner"]);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Admin Settings</h1>
      <Card>
        <CardContent className="p-6 text-sm text-[var(--text-secondary)]">
          Signed in as <strong>{auth.email}</strong> (Role: {auth.profile.role}). Financial,
          subscription pricing, and team permission settings are managed in the Owner Console.
        </CardContent>
      </Card>
    </div>
  );
}
