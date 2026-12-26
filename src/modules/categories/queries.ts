import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Category } from "@/types/database";

export async function getPublicCategories(): Promise<Category[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("categories")
      .select("*")
      .eq("is_active", true)
      .eq("is_visible_publicly", true)
      .is("parent_id", null)
      .order("sort_order", { ascending: true });

    return (data as Category[]) ?? [];
  } catch {
    return [];
  }
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("categories")
      .select("*")
      .eq("slug", slug)
      .eq("is_active", true)
      .single<Category>();

    return data ?? null;
  } catch {
    return null;
  }
}

export async function getSubcategories(parentId: string): Promise<Category[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("categories")
      .select("*")
      .eq("parent_id", parentId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    return (data as Category[]) ?? [];
  } catch {
    return [];
  }
}
