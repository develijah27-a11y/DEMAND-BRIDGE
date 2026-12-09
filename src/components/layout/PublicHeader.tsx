"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

const NAV_LINKS = [
  { href: "/how-it-works", label: "How It Works" },
  { href: "/categories", label: "Categories" },
  { href: "/coverage", label: "Coverage" },
  { href: "/for-businesses", label: "For Businesses" },
  { href: "/pricing", label: "Pricing" },
];

export function PublicHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#14532D] text-sm font-bold text-white dark:bg-emerald-600">
            DB
          </span>
          <span className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
            DemandBridge
          </span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          <Link
            href="/login"
            className="rounded-md px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            Sign in
          </Link>
          <Link
            href="/app/customer/requests/new"
            className="rounded-md bg-[#14532D] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0F3F22] dark:bg-emerald-600 dark:hover:bg-emerald-500"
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--text-primary)]"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-1.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                {item.label}
              </Link>
            ))}
            <hr className="border-[var(--border-subtle)]" />
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="rounded-md px-2 py-1.5 text-sm font-medium text-[var(--text-primary)]"
            >
              Sign in
            </Link>
            <Link
              href="/app/customer/requests/new"
              onClick={() => setOpen(false)}
              className="rounded-md bg-[#14532D] px-4 py-2.5 text-center text-sm font-medium text-white dark:bg-emerald-600"
            >
              Submit a Request
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
