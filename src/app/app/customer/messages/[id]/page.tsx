import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { ConversationThread, type ThreadMessage } from "@/components/domain/ConversationThread";

export default async function CustomerConversationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const auth = await requireRole(["customer"]);
  const supabase = await createClient();

  const [{ data: conv }, { data: messages }] = await Promise.all([
    supabase
      .from("conversations")
      .select("id, businesses(name), purchase_requests(title)")
      .eq("id", id)
      .eq("customer_id", auth.userId)
      .single(),
    supabase
      .from("messages")
      .select("id, sender_id, body, created_at")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true }),
  ]);

  if (!conv) notFound();

  const biz = Array.isArray(conv.businesses) ? conv.businesses[0] : conv.businesses;
  const req = Array.isArray(conv.purchase_requests) ? conv.purchase_requests[0] : conv.purchase_requests;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/app/customer/messages" className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400">
        ← Back to Messages
      </Link>
      <ConversationThread
        conversationId={conv.id}
        title={(biz as { name?: string } | null)?.name ?? "Merchant"}
        subtitle={`Request: ${(req as { title?: string } | null)?.title ?? "—"}`}
        currentUserId={auth.userId}
        messages={(messages as ThreadMessage[]) ?? []}
      />
    </div>
  );
}
