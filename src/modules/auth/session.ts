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

export async function getOptionalAuth(): Promise<AuthContext | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();

  if (!profile) return null;

  return {
    userId: user.id,
    email: user.email ?? null,
    profile,
  };
}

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
