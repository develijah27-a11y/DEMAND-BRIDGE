import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name is required")
    .max(120, "Full name must be at most 120 characters"),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: z
    .string()
    .trim()
    .max(50, "Phone number must be at most 50 characters")
    .optional()
    .default(""),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters")
    .regex(/[A-Za-z]/, "Password must contain at least one letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  role: z.enum(["customer", "merchant"]).default("customer"),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`register:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid registration details." },
      { status: 400 }
    );
  }

  const { fullName, email, phone, password, role } = parsed.data;
  const emailRl = checkRateLimit(`register-email:${email}`, 3, 60_000);
  if (!emailRl.allowed) {
    return NextResponse.json(
      { error: "Too many attempts for this email. Please wait a minute." },
      { status: 429 }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json(
      { error: "Authentication service is not configured yet." },
      { status: 503 }
    );
  }

  const origin =
    process.env.NEXT_PUBLIC_APP_URL ||
    new URL(request.url).origin;

  const cookieStore = await cookies();
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value, options }) =>
          cookieStore.set(name, value, options)
        );
      },
    },
  });

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin.replace(/\/$/, "")}/auth/callback?next=${encodeURIComponent(
        role === "merchant" ? "/app/business" : "/app/customer"
      )}`,
      data: {
        full_name: fullName,
        phone,
        intended_role: role,
      },
    },
  });

  if (error) {
    const msg = error.message.toLowerCase().includes("already")
      ? "An account with this email may already exist. Please sign in or reset your password."
      : error.message || "Could not create account.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const user = data.user;
  if (!user) {
    return NextResponse.json(
      { error: "Could not create account. Please try again." },
      { status: 400 }
    );
  }

  // Upsert profile row; only mark email_verified_at if Supabase actually confirmed it
  try {
    const admin = createAdminClient();
    await admin.from("profiles").upsert(
      {
        id: user.id,
        role,
        full_name: fullName,
        email,
        phone: phone || null,
        email_verified_at: user.email_confirmed_at ?? null,
        is_active: true,
      },
      { onConflict: "id" }
    );
  } catch {
    // Profile will be auto-healed on first authenticated request if upsert fails transiently
  }

  const requiresEmailVerification = !data.session || !user.email_confirmed_at;

  return NextResponse.json(
    {
      ok: true,
      userId: user.id,
      email,
      requiresEmailVerification,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
