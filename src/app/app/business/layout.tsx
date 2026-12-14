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
    { href: "/app/business", label: "Overview", icon: "dashboard", mobilePrimary: true },
    { href: "/app/business/opportunities", label: "Opportunities", shortLabel: "Opps", icon: "opportunities", mobilePrimary: true },
    { href: "/app/business/quotations", label: "My Quotations", shortLabel: "Quotes", icon: "quotes", mobilePrimary: true },
    { href: "/app/business/leads", label: "Lead Pipeline", shortLabel: "Pipeline", icon: "pipeline", mobilePrimary: true },
    { href: "/app/business/messages", label: "Messages", icon: "messages" },
    { href: "/app/business/profile", label: "Business Profile", icon: "business" },
    { href: "/app/business/catalogue", label: "Catalogue & Capabilities", icon: "catalogue" },
    { href: "/app/business/locations", label: "Service Areas", icon: "locations" },
    { href: "/app/business/analytics", label: "Analytics", icon: "analytics" },
    { href: "/app/business/billing", label: "Billing & Transactions", icon: "billing" },
    { href: "/app/business/subscription", label: "Subscription", icon: "subscription" },
    { href: "/app/business/notifications", label: "Notifications", icon: "bell", badgeCount: count ?? 0 },
    { href: "/app/business/settings", label: "Settings", icon: "settings" },
  ];

  return (
    <AppShell
      portalLabel="Merchant"
      userEmail={auth.email}
      navItems={navItems}
      primaryAction={{ href: "/app/business/opportunities", label: "Opportunities" }}
    >
      {children}
    </AppShell>
  );
}
