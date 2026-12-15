import React from "react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { getOptionalAuth } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getOptionalAuth();
  let unreadCount = 0;

  if (auth && isSupabaseConfigured()) {
    const supabase = await createClient();
    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", auth.userId)
      .is("read_at", null);
    unreadCount = count ?? 0;
  }

  const navItems: NavItem[] = [
    { href: "/app/customer", label: "Overview", icon: "dashboard", mobilePrimary: true },
    { href: "/app/customer/requests", label: "My Requests", shortLabel: "Requests", icon: "requests", mobilePrimary: true },
    { href: "/app/customer/offers", label: "Quotations", shortLabel: "Quotes", icon: "quotes", mobilePrimary: true },
    { href: "/app/customer/orders", label: "My Orders", shortLabel: "Orders", icon: "orders", mobilePrimary: true },
    { href: "/app/customer/messages", label: "Messages", icon: "messages" },
    { href: "/app/customer/wallet", label: "My Wallet", icon: "wallet" },
    { href: "/app/customer/favourites", label: "Saved Businesses", shortLabel: "Saved", icon: "saved" },
    { href: "/app/customer/notifications", label: "Notifications", shortLabel: "Alerts", icon: "bell", badgeCount: unreadCount },
    { href: "/app/customer/profile", label: "Profile", icon: "user" },
    { href: "/app/customer/settings", label: "Account Settings", icon: "settings" },
  ];

  return (
    <AppShell
      portalLabel="Customer"
      userEmail={auth?.email}
      navItems={navItems}
      primaryAction={{ href: "/app/customer/requests/new", label: "Create Request" }}
    >
      {children}
    </AppShell>
  );
}
