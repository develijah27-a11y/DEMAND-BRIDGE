"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldLabel, Input } from "@/components/ui/Input";
import { PublicHeader } from "@/components/layout/PublicHeader";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"password" | "otp">("password");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errParam = params.get("error");
    if (errParam) {
      if (errParam === "auth_callback_failed") {
        setError("That verification link is invalid or expired. Please request a new link.");
      } else if (errParam === "auth_unconfigured") {
        setError("Authentication service is not configured yet.");
      } else {
        setError(errParam);
      }
    }
  }, []);

  async function redirectAfterLogin() {
    const params = new URLSearchParams(window.location.search);
    const redirectParam = params.get("redirect");
    if (
      redirectParam &&
      redirectParam.startsWith("/") &&
      !redirectParam.startsWith("//") &&
      !redirectParam.startsWith("/\\")
    ) {
      router.push(redirectParam);
      router.refresh();
      return;
    }

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle<{ role: string }>();

      const roleRoutes: Record<string, string> = {
        customer: "/app/customer",
        merchant: "/app/business",
        admin: "/admin",
        owner: "/owner",
      };
      const dest = (profile?.role && roleRoutes[profile.role]) || "/app/customer";
      router.push(dest);
      router.refresh();
      return;
    }

    router.push("/app/customer");
    router.refresh();
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStatusMsg(null);
    setNeedsVerification(false);
    try {
      const supabase = createClient();
      const { error: authErr } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (authErr) throw authErr;
      await redirectAfterLogin();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to sign in.";
      if (msg.toLowerCase().includes("not confirmed")) {
        setNeedsVerification(true);
        setError("Please verify your email address before signing in.");
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleResendVerification() {
    if (!email.trim() || resending) return;
    setResending(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const json = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) {
        setError(json.error || "Could not resend verification email.");
        return;
      }
      setStatusMsg(json.message || "Verification link sent. Check your inbox and spam folder.");
    } catch {
      setError("Network error while resending verification email.");
    } finally {
      setResending(false);
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStatusMsg(null);
    try {
      const supabase = createClient();
      const { error: otpErr } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (otpErr) throw otpErr;
      setOtpSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send verification code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otpCode.trim(),
        type: "email",
      });
      if (verifyErr) throw verifyErr;
      await redirectAfterLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid verification code.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen min-h-[100svh] bg-[var(--bg-page)]">
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto flex max-w-md flex-col px-4 py-8 sm:py-12">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Sign in to DemandBridge</CardTitle>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Access your customer requests, merchant leads, or platform console.
            </p>
          </CardHeader>
          <CardContent>
            <div
              role="tablist"
              aria-label="Sign in method"
              className="mb-5 grid grid-cols-2 gap-2 rounded-lg bg-[var(--bg-subtle)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "password"}
                onClick={() => {
                  setMode("password");
                  setError(null);
                  setStatusMsg(null);
                  setNeedsVerification(false);
                }}
                className={`min-h-[44px] rounded-md py-1.5 text-xs font-medium transition-colors ${
                  mode === "password"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Password
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "otp"}
                onClick={() => {
                  setMode("otp");
                  setError(null);
                  setStatusMsg(null);
                  setNeedsVerification(false);
                }}
                className={`min-h-[44px] rounded-md py-1.5 text-xs font-medium transition-colors ${
                  mode === "otp"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Email Code (OTP)
              </button>
            </div>

            {statusMsg ? (
              <div
                role="status"
                className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                {statusMsg}
              </div>
            ) : null}

            {error ? (
              <div
                role="alert"
                className="animate-shake mb-4 space-y-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
              >
                <p>{error}</p>
                {needsVerification && email.trim() ? (
                  <button
                    type="button"
                    disabled={resending}
                    onClick={handleResendVerification}
                    className="text-xs font-semibold underline hover:opacity-80 disabled:opacity-50"
                  >
                    {resending ? "Sending..." : "Resend verification email"}
                  </button>
                ) : null}
              </div>
            ) : null}

            {mode === "password" ? (
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                <div>
                  <FieldLabel htmlFor="email" required>
                    Email address
                  </FieldLabel>
                  <Input
                    id="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.ug"
                    className="h-11"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="password" required>
                    Password
                  </FieldLabel>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11"
                  />
                </div>
                <Button type="submit" loading={loading} className="h-11 w-full">
                  Sign in
                </Button>
              </form>
            ) : !otpSent ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <FieldLabel htmlFor="otp-email" required>
                    Email address
                  </FieldLabel>
                  <Input
                    id="otp-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-11"
                  />
                </div>
                <Button type="submit" loading={loading} className="h-11 w-full">
                  Send verification code
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <p className="text-sm text-[var(--text-secondary)]">
                  Enter the 6-digit code sent to <strong>{email}</strong>.
                </p>
                <div>
                  <FieldLabel htmlFor="otp-code" required>
                    Verification code
                  </FieldLabel>
                  <Input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    className="h-11 text-center text-base tracking-widest"
                  />
                </div>
                <Button type="submit" loading={loading} className="h-11 w-full">
                  Verify &amp; Sign in
                </Button>
              </form>
            )}

            <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
              New to DemandBridge?{" "}
              <Link
                href="/register"
                className="font-medium text-[#DC2626] hover:underline dark:text-[#F87171]"
              >
                Create an account
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
