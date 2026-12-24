import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/PageHeader";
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
  const bizName = (biz as { name?: string } | null)?.name ?? "Merchant";
  const reqTitle = (req as { title?: string } | null)?.title ?? "—";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        backHref="/app/customer/messages"
        backLabel="Back to Messages"
        title={bizName}
        description={`Request: ${reqTitle}`}
      />
      <ConversationThread
        conversationId={conv.id}
        title={bizName}
        subtitle={`Request: ${reqTitle}`}
        currentUserId={auth.userId}
        messages={(messages as ThreadMessage[]) ?? []}
      />
    </div>
  );
}
