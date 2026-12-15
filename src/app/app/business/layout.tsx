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
    { href: "/app/business", label: "Home", shortLabel: "Home", icon: "dashboard", mobilePrimary: true },
    { href: "/app/business/opportunities", label: "Customer Orders", shortLabel: "Orders", icon: "opportunities", mobilePrimary: true },
    { href: "/app/business/quotations", label: "Price Quotes", shortLabel: "Quotes", icon: "quotes", mobilePrimary: true },
    { href: "/app/business/orders", label: "Confirmed Orders", shortLabel: "Confirmed", icon: "orders" },
    { href: "/app/business/leads", label: "Sales Pipeline", shortLabel: "Sales", icon: "pipeline", mobilePrimary: true },
    { href: "/app/business/messages", label: "Messages", icon: "messages" },
    { href: "/app/business/profile", label: "Business Profile", icon: "business" },
    { href: "/app/business/verification", label: "Business Verification", icon: "verification" },
    { href: "/app/business/catalogue", label: "Products & Services", icon: "catalogue" },
    { href: "/app/business/locations", label: "Delivery Districts", icon: "locations" },
    { href: "/app/business/analytics", label: "Performance", icon: "analytics" },
    { href: "/app/business/billing", label: "Billing & Payments", icon: "billing" },
    { href: "/app/business/wallet", label: "Business Wallet", icon: "wallet" },
    { href: "/app/business/subscription", label: "Plan & Limits", icon: "subscription" },
    { href: "/app/business/notifications", label: "Notifications", icon: "bell", badgeCount: count ?? 0 },
    { href: "/app/business/settings", label: "Settings", icon: "settings" },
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
