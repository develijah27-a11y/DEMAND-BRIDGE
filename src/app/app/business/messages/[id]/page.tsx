import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { ConversationThread, type ThreadMessage } from "@/components/domain/ConversationThread";

export default async function MerchantConversationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const [{ data: conv }, { data: messages }] = await Promise.all([
    supabase
      .from("conversations")
      .select("id, purchase_requests(title, contact_name)")
      .eq("id", id)
      .single(),
    supabase
      .from("messages")
      .select("id, sender_id, body, created_at")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true }),
  ]);

  if (!conv) notFound();

  const req = Array.isArray(conv.purchase_requests) ? conv.purchase_requests[0] : conv.purchase_requests;
  const reqObj = req as { title?: string; contact_name?: string } | null;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/app/business/messages" className="text-xs font-medium text-[#356AE6] hover:underline dark:text-[#8FB0FF]">
        ← Back to Messages
      </Link>
      <ConversationThread
        conversationId={conv.id}
        title={reqObj?.contact_name || "Customer"}
        subtitle={`Request: ${reqObj?.title ?? "—"}`}
        currentUserId={auth.userId}
        messages={(messages as ThreadMessage[]) ?? []}
      />
    </div>
  );
}
