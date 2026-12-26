import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getDefaultHomeForRole } from "@/modules/auth/session";
import type { UserRole } from "@/types/database";

function isSafeRedirectPath(next: string | null): next is string {
  return Boolean(next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\"));
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next");

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/login?error=auth_unconfigured`);
  }

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error.message)}`);
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) {
      return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error.message)}`);
    }
  } else {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    // Stamp email_verified_at in profiles once Supabase confirms the user's email
    if (user.email_confirmed_at) {
      try {
        const { createAdminClient } = await import("@/lib/supabase/admin");
        const admin = createAdminClient();
        await admin
          .from("profiles")
          .update({ email_verified_at: user.email_confirmed_at })
          .eq("id", user.id)
          .is("email_verified_at", null);
      } catch {
        // Non-blocking: verification already succeeded in Supabase Auth
      }
    }

    if (isSafeRedirectPath(next)) {
      return NextResponse.redirect(`${origin}${next}`);
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle<{ role: UserRole }>();

    if (profile?.role) {
      return NextResponse.redirect(`${origin}${getDefaultHomeForRole(profile.role)}`);
    }
  }

  if (isSafeRedirectPath(next)) {
    return NextResponse.redirect(`${origin}${next}`);
  }

  return NextResponse.redirect(`${origin}/app/customer`);
}
