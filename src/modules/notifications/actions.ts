"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { assertRole } from "@/modules/auth/session";
import { toActionError, AppError, type ActionResult } from "@/lib/errors";

export async function markNotificationReadAction(notificationId: string): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer", "merchant", "admin", "owner"]);
    const supabase = await createClient();

    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notificationId)
      .eq("user_id", auth.userId);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    revalidatePath("/app/customer/notifications");
    revalidatePath("/app/business/notifications");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer", "merchant", "admin", "owner"]);
    const supabase = await createClient();

    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", auth.userId)
      .is("read_at", null);

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    revalidatePath("/app/customer/notifications");
    revalidatePath("/app/business/notifications");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}
