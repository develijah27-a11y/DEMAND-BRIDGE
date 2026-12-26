import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Location } from "@/types/database";

export async function getActiveLocations(): Promise<Location[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("locations")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    return (data as Location[]) ?? [];
  } catch {
    return [];
  }
}
