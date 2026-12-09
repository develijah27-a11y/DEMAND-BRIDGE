import React from "react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { getOptionalAuth } from "@/modules/auth/session";

const CUSTOMER_NAV: NavItem[] = [
  { href: "/app/customer", label: "Dashboard" },
  { href: "/app/customer/requests/new", label: "New Request" },
  { href: "/app/customer/requests", label: "My Requests" },
  { href: "/app/customer/offers", label: "Offers" },
  { href: "/app/customer/messages", label: "Messages" },
  { href: "/app/customer/notifications", label: "Notifications" },
  { href: "/app/customer/favourites", label: "Saved Businesses" },
  { href: "/app/customer/profile", label: "Profile" },
  { href: "/app/customer/settings", label: "Settings" },
];

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getOptionalAuth();

  return (
    <AppShell
      portalLabel="Customer"
      userEmail={auth?.email}
      navItems={CUSTOMER_NAV}
    >
      {children}
    </AppShell>
  );
}
