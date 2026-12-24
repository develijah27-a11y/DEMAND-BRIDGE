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
    { href: "/app/business", label: "Overview", icon: "dashboard", group: "Sales & Orders" },
    { href: "/app/business/opportunities", label: "Incoming Requests", shortLabel: "Incoming", icon: "opportunities", group: "Sales & Orders" },
    { href: "/app/business/quotations", label: "Price Quotes", shortLabel: "Quotes", icon: "quotes", group: "Sales & Orders" },
    { href: "/app/business/orders", label: "Confirmed Orders", shortLabel: "Confirmed", icon: "orders", group: "Sales & Orders" },
    { href: "/app/business/leads", label: "Sales Pipeline", shortLabel: "Pipeline", icon: "pipeline", group: "Sales & Orders" },
    { href: "/app/business/messages", label: "Messages", icon: "messages", group: "Sales & Orders" },
    { href: "/app/business/profile", label: "Business Profile", icon: "business", group: "Business Setup" },
    { href: "/app/business/verification", label: "Verification", icon: "verification", group: "Business Setup" },
    { href: "/app/business/catalogue", label: "Products & Services", icon: "catalogue", group: "Business Setup" },
    { href: "/app/business/locations", label: "Delivery Districts", icon: "locations", group: "Business Setup" },
    { href: "/app/business/analytics", label: "Performance", icon: "analytics", group: "Finance & Insights" },
    { href: "/app/business/billing", label: "Billing & Payments", icon: "billing", group: "Finance & Insights" },
    { href: "/app/business/wallet", label: "Business Wallet", icon: "wallet", group: "Finance & Insights" },
    { href: "/app/business/subscription", label: "Plan & Limits", icon: "subscription", group: "Finance & Insights" },
    { href: "/app/business/notifications", label: "Notifications", icon: "bell", group: "Account", badgeCount: count ?? 0 },
    { href: "/app/business/settings", label: "Settings", icon: "settings", group: "Account" },
  ];

  return (
    <AppShell
      portalLabel="Merchant"
      userEmail={auth.email}
      navItems={navItems}
    >
      {children}
    </AppShell>
  );
}
