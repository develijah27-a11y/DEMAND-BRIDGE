import { createAdminClient } from "@/lib/supabase/admin";

export interface NotifyParams {
  userId: string;
  eventType: string;
  title: string;
  body: string;
  actionUrl?: string;
  metadata?: Record<string, unknown>;
  sendEmail?: boolean;
  recipientEmail?: string | null;
}

/**
 * Centralized notification service.
 * Always writes an in-app notification and logs delivery attempts.
 * Email is dispatched only when RESEND_API_KEY is configured.
 */
export async function notify(params: NotifyParams): Promise<void> {
  const admin = createAdminClient();

  const { data: notif, error } = await admin
    .from("notifications")
    .insert({
      user_id: params.userId,
      event_type: params.eventType,
      title: params.title,
      body: params.body,
      action_url: params.actionUrl ?? null,
      metadata: params.metadata ?? {},
    })
    .select("id")
    .single<{ id: string }>();

  if (error || !notif) return;

  await admin.from("notification_deliveries").insert({
    notification_id: notif.id,
    channel: "in_app",
    status: "sent",
    provider: "supabase_postgres",
    sent_at: new Date().toISOString(),
  });

  if (params.sendEmail && params.recipientEmail) {
    const resendKey = process.env.RESEND_API_KEY;
    if (!resendKey) {
      await admin.from("notification_deliveries").insert({
        notification_id: notif.id,
        channel: "email",
        status: "skipped_unconfigured",
        provider: "resend",
        error_message: "RESEND_API_KEY is not configured",
      });
      return;
    }

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || "DemandBridge <noreply@demandbridge.ug>",
          to: [params.recipientEmail],
          subject: params.title,
          text: params.body,
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        await admin.from("notification_deliveries").insert({
          notification_id: notif.id,
          channel: "email",
          status: "failed",
          provider: "resend",
          error_message: text.slice(0, 500),
        });
      } else {
        const json = (await res.json()) as { id?: string };
        await admin.from("notification_deliveries").insert({
          notification_id: notif.id,
          channel: "email",
          status: "sent",
          provider: "resend",
          provider_message_id: json.id ?? null,
          sent_at: new Date().toISOString(),
        });
      }
    } catch (err) {
      await admin.from("notification_deliveries").insert({
        notification_id: notif.id,
        channel: "email",
        status: "failed",
        provider: "resend",
        error_message: err instanceof Error ? err.message : "Email dispatch failed",
      });
    }
  }
}
