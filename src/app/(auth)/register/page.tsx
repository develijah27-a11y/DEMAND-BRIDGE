"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldLabel, Input } from "@/components/ui/Input";
import { PublicHeader } from "@/components/layout/PublicHeader";

export default function RegisterPage() {
  const router = useRouter();
  const [role, setRole] = useState<"customer" | "merchant">("customer");
  const [nextUrl, setNextUrl] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("role") === "merchant") {
      setRole("merchant");
    }
    const n = params.get("next");
    if (n && n.startsWith("/") && !n.startsWith("//")) {
      setNextUrl(n);
    }
  }, []);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, phone, password, role }),
      });

      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Registration failed. Please check your details and try again.");
      }

      const dest = nextUrl || (role === "merchant" ? "/app/business" : "/app/customer");
      router.push(dest);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Network error while creating your account. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-page)]">
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto flex max-w-md flex-col px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Create your DemandBridge account</CardTitle>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Choose whether you are requesting products/services or supplying them.
            </p>
          </CardHeader>
          <CardContent>
            <div
              role="tablist"
              aria-label="Account type"
              className="mb-5 grid grid-cols-2 gap-2 rounded-lg bg-[var(--bg-subtle)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={role === "customer"}
                onClick={() => setRole("customer")}
                className={`min-h-[40px] rounded-md py-2 text-xs font-medium transition-colors ${
                  role === "customer"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Customer (Buyer)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={role === "merchant"}
                onClick={() => setRole("merchant")}
                className={`min-h-[40px] rounded-md py-2 text-xs font-medium transition-colors ${
                  role === "merchant"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Business (Merchant)
              </button>
            </div>

            {error ? (
              <div
                role="alert"
                aria-live="assertive"
                className="animate-shake mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
              >
                {error}
              </div>
            ) : null}

            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <FieldLabel htmlFor="fullName" required>
                  Full name
                </FieldLabel>
                <Input
                  id="fullName"
                  name="name"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Namukasa"
                />
              </div>
              <div>
                <FieldLabel htmlFor="reg-email" required>
                  Email address
                </FieldLabel>
                <Input
                  id="reg-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jane@example.com"
                />
              </div>
              <div>
                <FieldLabel htmlFor="phone">Phone number (Uganda)</FieldLabel>
                <Input
                  id="phone"
                  name="tel"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+256 7XX XXX XXX"
                />
              </div>
              <div>
                <FieldLabel htmlFor="reg-password" required>
                  Password
                </FieldLabel>
                <Input
                  id="reg-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                />
              </div>
              <Button type="submit" loading={loading} className="w-full">
                {role === "merchant" ? "Create Business Account" : "Create Free Account"}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-medium text-[#DC2626] hover:underline dark:text-[#F87171]"
              >
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
