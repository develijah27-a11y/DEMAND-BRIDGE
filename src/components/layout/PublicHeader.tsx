"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/how-it-works", label: "How It Works" },
  { href: "/categories", label: "Categories" },
  { href: "/businesses", label: "Businesses" },
  { href: "/coverage", label: "Coverage" },
  { href: "/for-businesses", label: "For Businesses" },
  { href: "/pricing", label: "Pricing" },
];

export function PublicHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="liquid-glass sticky top-0 z-40 border-b">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111827] text-xs font-bold text-white ring-1 ring-[#356AE6]/40 dark:bg-[#356AE6]">
            DB
          </span>
          <span className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
            DemandBridge
          </span>
        </Link>

        <nav className="hidden items-center gap-5 md:flex">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "text-sm font-medium transition-colors duration-150",
                  active
                    ? "text-[#356AE6] dark:text-[#8FB0FF]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          <Link
            href="/login"
            className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            Sign in
          </Link>
          <Link
            href="/app/customer/requests/new"
            className="rounded-lg bg-[#356AE6] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#2656C9] dark:bg-[#4B7FF0] dark:hover:bg-[#356AE6]"
          >
            Submit Request
          </Link>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="liquid-glass animate-morph border-t bg-[var(--bg-popover)] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                {item.label}
              </Link>
            ))}
            <hr className="my-1 border-[var(--border-subtle)]" />
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-primary)]"
            >
              Sign in
            </Link>
            <Link
              href="/app/customer/requests/new"
              onClick={() => setOpen(false)}
              className="rounded-lg bg-[#356AE6] px-4 py-2.5 text-center text-sm font-medium text-white"
            >
              Submit a Request
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
