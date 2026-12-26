import { NextResponse } from "next/server";
import { getOptionalAuth } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ unreadCount: 0, latest: [] });
  }

  const auth = await getOptionalAuth();
  if (!auth) {
    return NextResponse.json({ unreadCount: 0, latest: [] }, { status: 401 });
  }

  const supabase = await createClient();
  const [{ count }, { data: latest }] = await Promise.all([
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", auth.userId)
      .is("read_at", null),
    supabase
      .from("notifications")
      .select("id, title, body, action_url, created_at")
      .eq("user_id", auth.userId)
      .is("read_at", null)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  return NextResponse.json(
    {
      unreadCount: count ?? 0,
      latest: latest ?? [],
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
