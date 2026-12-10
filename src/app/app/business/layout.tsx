import React from "react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function MerchantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", auth.userId)
    .is("read_at", null);

  const navItems: NavItem[] = [
    { href: "/app/business", label: "Dashboard" },
    { href: "/app/business/opportunities", label: "Opportunities" },
    { href: "/app/business/leads", label: "Lead Pipeline" },
    { href: "/app/business/quotations", label: "Quotations" },
    { href: "/app/business/messages", label: "Messages" },
    { href: "/app/business/profile", label: "Business Profile" },
    { href: "/app/business/catalogue", label: "Catalogue & Capabilities" },
    { href: "/app/business/locations", label: "Service Areas" },
    { href: "/app/business/analytics", label: "Analytics" },
    { href: "/app/business/billing", label: "Billing & Ledger" },
    { href: "/app/business/subscription", label: "Subscription" },
    { href: "/app/business/notifications", label: "Notifications", badgeCount: count ?? 0 },
    { href: "/app/business/settings", label: "Settings" },
  ];

  return (
    <AppShell portalLabel="Merchant" userEmail={auth.email} navItems={navItems}>
      {children}
    </AppShell>
  );
}
