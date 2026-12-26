import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isSupabaseConfigured } from "@/lib/env";

const resendSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Authentication service is not configured yet." },
      { status: 503 }
    );
  }

  const ip = getClientIp(request);
  const ipRl = checkRateLimit(`resend-ip:${ip}`, 6, 60_000);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute before trying again." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = resendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Enter a valid email address." },
      { status: 400 }
    );
  }

  const { email } = parsed.data;
  const emailRl = checkRateLimit(`resend-email:${email}`, 2, 60_000);
  if (!emailRl.allowed) {
    return NextResponse.json(
      { error: "A verification email was just sent. Please wait a minute before resending." },
      { status: 429 }
    );
  }

  const origin = (process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(/\/$/, "");
  const supabase = await createClient();

  await supabase.auth
    .resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: `${origin}/auth/callback`,
      },
    })
    .catch(() => {
      // Return generic success below to avoid account enumeration
    });

  return NextResponse.json(
    {
      ok: true,
      message: "If an unverified account exists for that email, a verification link has been sent.",
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
