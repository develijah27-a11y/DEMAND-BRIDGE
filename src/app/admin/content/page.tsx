import { requireRole } from "@/modules/auth/session";
import { Card, CardContent } from "@/components/ui/Card";

export default async function AdminContentPage() {
  await requireRole(["admin", "owner"]);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Public Content</h1>
      <Card>
        <CardContent className="p-6 text-sm text-[var(--text-secondary)]">
          Public categories, coverage status, and verified business listings are dynamically driven
          from the database. Use Categories and Locations in the sidebar to manage what appears
          publicly.
        </CardContent>
      </Card>
    </div>
  );
}
