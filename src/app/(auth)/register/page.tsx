"use client";

import React, { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldLabel, Input } from "@/components/ui/Input";
import { PublicHeader } from "@/components/layout/PublicHeader";

export default function RegisterPage() {
  const [role, setRole] = useState<"customer" | "merchant">("customer");
  const [nextUrl, setNextUrl] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");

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
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const callbackUrl = nextUrl
        ? `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextUrl)}`
        : `${window.location.origin}/auth/callback`;
      const { error: signUpErr } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: callbackUrl,
          data: {
            full_name: fullName,
            phone,
            intended_role: role,
          },
        },
      });
      if (signUpErr) throw signUpErr;
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-page)]">
      <PublicHeader />
      <main className="mx-auto flex max-w-md flex-col px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Create your DemandBridge account</CardTitle>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Choose whether you are requesting products/services or supplying them.
            </p>
          </CardHeader>
          <CardContent>
            {success ? (
              <div className="space-y-3 rounded-lg border border-[#356AE6]/30 bg-[#356AE6]/10 p-4 text-sm text-[var(--text-primary)]">
                <p className="font-semibold">Check your email to confirm your account</p>
                <p>
                  We sent a confirmation link to <strong>{email}</strong>. Once confirmed, you will
                  be directed to your {role === "merchant" ? "merchant onboarding" : "customer"}{" "}
                  dashboard.
                </p>
                <Link href="/login" className="inline-block font-medium underline">
                  Go to Sign in
                </Link>
              </div>
            ) : (
              <>
                <div className="mb-5 grid grid-cols-2 gap-2 rounded-md bg-[var(--bg-subtle)] p-1">
                  <button
                    type="button"
                    onClick={() => setRole("customer")}
                    className={`rounded py-2 text-xs font-medium ${
                      role === "customer"
                        ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    Customer (Buyer)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole("merchant")}
                    className={`rounded py-2 text-xs font-medium ${
                      role === "merchant"
                        ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    Business (Merchant)
                  </button>
                </div>

                {error ? (
                  <div role="alert" className="animate-shake mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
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
                      type="email"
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
                      type="tel"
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
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                    />
                  </div>
                  <Button type="submit" loading={loading} className="w-full">
                    {role === "merchant" ? "Register Business Account" : "Create Customer Account"}
                  </Button>
                </form>

                <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
                  Already have an account?{" "}
                  <Link href="/login" className="font-medium text-[#356AE6] hover:underline dark:text-[#8FB0FF]">
                    Sign in
                  </Link>
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
