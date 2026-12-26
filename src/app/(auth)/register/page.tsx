"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldHint, FieldLabel, Input } from "@/components/ui/Input";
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

  // Email verification pending state
  const [awaitingVerification, setAwaitingVerification] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("role") === "merchant") {
      setRole("merchant");
    }
    const n = params.get("next");
    if (n && n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\")) {
      setNextUrl(n);
    }
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const hasLength = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);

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

      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        requiresEmailVerification?: boolean;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Registration failed. Please check your details and try again.");
      }

      if (json.requiresEmailVerification) {
        setAwaitingVerification(true);
        setCooldown(30);
        return;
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

  async function handleResend() {
    if (resending || cooldown > 0) return;
    setResending(true);
    setResendMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Could not resend verification email.");
      }
      setResendMessage(json.message || "Verification link sent. Please check your inbox and spam folder.");
      setCooldown(30);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend verification email.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="min-h-screen min-h-[100svh] bg-[var(--bg-page)]">
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto flex max-w-md flex-col px-4 py-8 sm:py-12">
        <Card>
          {awaitingVerification ? (
            <CardContent className="space-y-5 p-6 text-center sm:p-8">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DC2626]/10 text-[#DC2626] dark:bg-[#EF4444]/15 dark:text-[#F87171]">
                <MailCheck className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-[var(--text-primary)]">
                  Verify your email address
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  We sent a verification link to{" "}
                  <strong className="break-all text-[var(--text-primary)]">{email}</strong>. Tap the
                  link in your email to activate your DemandBridge account.
                </p>
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  Don&apos;t see it? Check your spam or promotions folder.
                </p>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="animate-shake rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-left text-xs text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
                >
                  {error}
                </div>
              ) : null}

              {resendMessage ? (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-left text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>{resendMessage}</span>
                </div>
              ) : null}

              <div className="space-y-2.5 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  loading={resending}
                  disabled={cooldown > 0}
                  onClick={handleResend}
                  className="h-11 w-full"
                >
                  {cooldown > 0
                    ? `Resend verification email (${cooldown}s)`
                    : "Resend verification email"}
                </Button>
                <Link
                  href="/login"
                  className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#DC2626] px-4 text-sm font-medium text-white transition-colors hover:bg-[#B91C1C]"
                >
                  Go to Sign in
                </Link>
              </div>
            </CardContent>
          ) : (
            <>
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
                    className={`min-h-[44px] rounded-md py-2 text-xs font-medium transition-colors ${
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
                    className={`min-h-[44px] rounded-md py-2 text-xs font-medium transition-colors ${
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
                      className="h-11"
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
                      inputMode="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jane@example.com"
                      className="h-11"
                    />
                    <FieldHint>We will send a verification link to this email.</FieldHint>
                  </div>
                  <div>
                    <FieldLabel htmlFor="phone">Phone number (Uganda)</FieldLabel>
                    <Input
                      id="phone"
                      name="tel"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+256 7XX XXX XXX"
                      className="h-11"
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
                      className="h-11"
                    />
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                      <span className={hasLength ? "text-emerald-700 dark:text-emerald-400" : "text-[var(--text-muted)]"}>
                        {hasLength ? "✓" : "○"} 8+ characters
                      </span>
                      <span className={hasLetter ? "text-emerald-700 dark:text-emerald-400" : "text-[var(--text-muted)]"}>
                        {hasLetter ? "✓" : "○"} Letter
                      </span>
                      <span className={hasNumber ? "text-emerald-700 dark:text-emerald-400" : "text-[var(--text-muted)]"}>
                        {hasNumber ? "✓" : "○"} Number
                      </span>
                    </div>
                  </div>
                  <Button type="submit" loading={loading} className="h-11 w-full">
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
            </>
          )}
        </Card>
      </main>
    </div>
  );
}
