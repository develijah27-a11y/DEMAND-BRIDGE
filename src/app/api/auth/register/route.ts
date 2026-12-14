import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";

const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().max(30).optional().default(""),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  role: z.enum(["customer", "merchant"]).default("customer"),
});

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please wait a minute." },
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
  const admin = createAdminClient();

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      phone,
      intended_role: role,
    },
  });

  if (error || !data.user) {
    const msg = error?.message?.toLowerCase().includes("already")
      ? "An account with this email already exists. Please sign in instead."
      : error?.message || "Could not create account.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  // Ensure profile row is immediately synced with chosen role
  await admin.from("profiles").upsert(
    {
      id: data.user.id,
      role,
      full_name: fullName,
      email,
      phone: phone || null,
      email_verified_at: new Date().toISOString(),
      is_active: true,
    },
    { onConflict: "id" }
  );

  return NextResponse.json({ ok: true, userId: data.user.id });
}
