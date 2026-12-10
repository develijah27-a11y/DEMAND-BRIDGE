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
    { href: "/app/customer", label: "Dashboard" },
    { href: "/app/customer/requests/new", label: "New Request" },
    { href: "/app/customer/requests", label: "My Requests" },
    { href: "/app/customer/offers", label: "Offers" },
    { href: "/app/customer/messages", label: "Messages" },
    { href: "/app/customer/notifications", label: "Notifications", badgeCount: unreadCount },
    { href: "/app/customer/favourites", label: "Saved Businesses" },
    { href: "/app/customer/profile", label: "Profile" },
    { href: "/app/customer/settings", label: "Settings" },
  ];

  return (
    <AppShell portalLabel="Customer" userEmail={auth?.email} navItems={navItems}>
      {children}
    </AppShell>
  );
}
