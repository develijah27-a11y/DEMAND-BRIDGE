"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertRole } from "@/modules/auth/session";
import { toActionError, AppError, type ActionResult } from "@/lib/errors";
import { notify } from "@/modules/notifications/service";

const sendMessageSchema = z.object({
  conversationId: z.string().uuid(),
  body: z.string().trim().min(1, "Message cannot be empty").max(2000),
});

export async function sendMessageAction(input: unknown): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer", "merchant", "admin", "owner"]);
    const parsed = sendMessageSchema.safeParse(input);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || "Invalid message.", "VALIDATION_ERROR", 400);
    }

    const { conversationId, body } = parsed.data;
    const supabase = await createClient();
    const admin = createAdminClient();

    const { data: conv } = await supabase
      .from("conversations")
      .select("id, customer_id, business_id, is_active, businesses(owner_profile_id, name)")
      .eq("id", conversationId)
      .single();

    if (!conv || !conv.is_active) {
      throw new AppError("Conversation not found or inactive.", "NOT_FOUND", 404);
    }

    const { error } = await supabase.from("messages").insert({
      conversation_id: conversationId,
      sender_id: auth.userId,
      body,
    });

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    await admin
      .from("conversations")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", conversationId);

    const biz = Array.isArray(conv.businesses) ? conv.businesses[0] : conv.businesses;
    const bizOwnerId = (biz as { owner_profile_id?: string } | null)?.owner_profile_id;
    const recipientId = auth.userId === conv.customer_id ? bizOwnerId : conv.customer_id;

    if (recipientId) {
      await notify({
        userId: recipientId,
        eventType: "NEW_MESSAGE",
        title: "New message on DemandBridge",
        body: body.slice(0, 140),
        actionUrl:
          recipientId === conv.customer_id
            ? `/app/customer/messages/${conversationId}`
            : `/app/business/messages/${conversationId}`,
      });
    }

    revalidatePath(`/app/customer/messages/${conversationId}`);
    revalidatePath(`/app/business/messages/${conversationId}`);
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}
