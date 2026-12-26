import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Profile, UserRole } from "@/types/database";
import { AppError } from "@/lib/errors";

export interface AuthContext {
  userId: string;
  email: string | null;
  profile: Profile;
}

/**
 * Per-request cached auth + profile loader.
 * Deduplicates Supabase auth.getUser() and profiles lookups across layouts and pages
 * within the same React Server Component render for faster page loads.
 */
export const getOptionalAuth = cache(async (): Promise<AuthContext | null> => {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  let { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  // Auto-heal missing profile so a valid auth session never causes a redirect loop
  if (!profile) {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const admin = createAdminClient();
    const intendedRole = user.user_metadata?.intended_role === "merchant" ? "merchant" : "customer";
    const { data: created } = await admin
      .from("profiles")
      .upsert(
        {
          id: user.id,
          role: intendedRole,
          full_name: (user.user_metadata?.full_name as string) || "",
          email: user.email ?? null,
          phone: user.phone ?? null,
          email_verified_at: user.email_confirmed_at ?? null,
        },
        { onConflict: "id" }
      )
      .select("*")
      .single<Profile>();
    profile = created ?? null;
  }

  if (!profile || !profile.is_active) return null;

  return {
    userId: user.id,
    email: user.email ?? null,
    profile,
  };
});

export async function requireAuth(redirectTo: string = "/login"): Promise<AuthContext> {
  const ctx = await getOptionalAuth();
  if (!ctx) {
    redirect(redirectTo);
  }
  return ctx;
}

export async function requireRole(
  allowedRoles: UserRole[],
  redirectTo: string = "/login"
): Promise<AuthContext> {
  const ctx = await requireAuth(redirectTo);
  if (!allowedRoles.includes(ctx.profile.role)) {
    redirect(getDefaultHomeForRole(ctx.profile.role));
  }
  return ctx;
}

/**
 * Strict server-action RBAC guard (throws AppError instead of redirecting).
 */
export async function assertRole(allowedRoles: UserRole[]): Promise<AuthContext> {
  if (!isSupabaseConfigured()) {
    throw new AppError("Database is not configured yet.", "SUPABASE_UNCONFIGURED", 503);
  }
  const ctx = await getOptionalAuth();
  if (!ctx) {
    throw new AppError("Authentication required.", "UNAUTHORIZED", 401);
  }
  if (!allowedRoles.includes(ctx.profile.role)) {
    throw new AppError("You do not have permission for this action.", "FORBIDDEN", 403);
  }
  return ctx;
}

export function getDefaultHomeForRole(role: UserRole): string {
  switch (role) {
    case "customer":
      return "/app/customer";
    case "merchant":
      return "/app/business";
    case "admin":
      return "/admin";
    case "owner":
      return "/owner";
  }
}
