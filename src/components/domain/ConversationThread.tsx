"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { sendMessageAction } from "@/modules/messaging/actions";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Textarea } from "@/components/ui/Input";
import { formatDate } from "@/lib/utils";

export interface ThreadMessage {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export function ConversationThread({
  conversationId,
  title,
  subtitle,
  currentUserId,
  messages,
}: {
  conversationId: string;
  title: string;
  subtitle?: string;
  currentUserId: string;
  messages: ThreadMessage[];
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setLoading(true);
    setError(null);

    const res = await sendMessageAction({ conversationId, body });
    setLoading(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setBody("");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {subtitle ? <p className="mt-1 text-xs text-[var(--text-muted)]">{subtitle}</p> : null}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="max-h-96 space-y-3 overflow-y-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-4">
          {messages.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">
              No messages yet. Start the conversation below.
            </p>
          ) : (
            messages.map((m) => {
              const mine = m.sender_id === currentUserId;
              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[82%] rounded-xl px-3.5 py-2.5 text-sm ${
                      mine
                        ? "bg-[#DC2626] text-white dark:bg-[#DC2626]"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    }`}
                  >
                    <p
                      className={`mb-0.5 text-[10px] font-semibold ${
                        mine ? "text-red-100/90" : "text-[var(--text-muted)]"
                      }`}
                    >
                      {mine ? "You" : title}
                    </p>
                    <p className="whitespace-pre-wrap">{m.body}</p>
                    <p
                      className={`mt-1 text-[10px] ${
                        mine ? "text-red-100/90" : "text-[var(--text-muted)]"
                      }`}
                    >
                      {formatDate(m.created_at)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {error ? (
          <p role="alert" className="animate-shake text-xs text-red-600 dark:text-red-400">{error}</p>
        ) : null}

        <form onSubmit={handleSend} className="space-y-3">
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your message..."
            className="min-h-20"
            required
          />
          <div className="flex justify-end">
            <Button type="submit" loading={loading}>
              Send Message
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
