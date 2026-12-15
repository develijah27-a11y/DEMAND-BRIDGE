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

const EMAIL_ENABLED_EVENTS = new Set([
  "NEW_OPPORTUNITY",
  "QUOTATION_SUBMITTED",
  "OFFER_SELECTED",
  "BILLING_EVENT",
  "BUSINESS_VERIFICATION_UPDATED",
  "BUSINESS_VERIFICATION",
  "ESCROW_DISPUTE",
  "ORDER_REFUNDED",
  "NEW_REVIEW",
]);

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Centralized notification service.
 * Always writes an in-app notification and logs delivery attempts.
 * Automatically dispatches email via Resend for key commercial events when RESEND_API_KEY is configured.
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

  const shouldEmail = params.sendEmail ?? EMAIL_ENABLED_EVENTS.has(params.eventType);
  if (!shouldEmail) return;

  let toEmail = params.recipientEmail ?? null;
  if (!toEmail) {
    const { data: prof } = await admin
      .from("profiles")
      .select("email")
      .eq("id", params.userId)
      .maybeSingle<{ email: string | null }>();
    toEmail = prof?.email ?? null;
  }

  if (!toEmail) return;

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

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://demand-bridge-eta.vercel.app";
  const ctaUrl = params.actionUrl
    ? `${appUrl.replace(/\/$/, "")}${params.actionUrl.startsWith("/") ? "" : "/"}${params.actionUrl}`
    : appUrl;

  const html = `
    <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#F4F6FA; padding:24px; color:#111827;">
      <div style="max-width:560px; margin:0 auto; background:#FFFFFF; border:1px solid #E2E7EF; border-radius:14px; overflow:hidden;">
        <div style="background:#111827; padding:18px 24px; color:#FFFFFF;">
          <span style="font-size:18px; font-weight:700; letter-spacing:-0.01em;">Demand<span style="color:#F59E0B;">Bridge</span></span>
        </div>
        <div style="padding:24px;">
          <h2 style="margin:0 0 10px; font-size:18px; color:#111827;">${escapeHtml(params.title)}</h2>
          <p style="margin:0 0 20px; font-size:14px; line-height:1.6; color:#4B5563;">${escapeHtml(params.body)}</p>
          <a href="${escapeHtml(ctaUrl)}" style="display:inline-block; background:#356AE6; color:#FFFFFF; text-decoration:none; font-size:14px; font-weight:600; padding:11px 18px; border-radius:8px;">Open in DemandBridge</a>
        </div>
        <div style="padding:14px 24px; background:#F8FAFC; border-top:1px solid #E2E7EF; font-size:12px; color:#697586;">
          You received this update from DemandBridge.
        </div>
      </div>
    </div>
  `.trim();

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "DemandBridge <onboarding@resend.dev>",
        to: [toEmail],
        subject: params.title,
        text: `${params.body}\n\nOpen in DemandBridge: ${ctaUrl}`,
        html,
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

export async function notifyAdminsAndOwners(params: {
  eventType?: string;
  title: string;
  body: string;
  actionUrl?: string;
  sendEmail?: boolean;
}): Promise<void> {
  const admin = createAdminClient();
  const { data: admins } = await admin
    .from("profiles")
    .select("id, email")
    .in("role", ["admin", "owner"])
    .eq("is_active", true);

  if (!admins || admins.length === 0) return;

  await Promise.all(
    admins.map((a) =>
      notify({
        userId: a.id,
        recipientEmail: a.email,
        eventType: params.eventType ?? "BILLING_EVENT",
        title: params.title,
        body: params.body,
        actionUrl: params.actionUrl,
        sendEmail: params.sendEmail ?? true,
      })
    )
  );
}
