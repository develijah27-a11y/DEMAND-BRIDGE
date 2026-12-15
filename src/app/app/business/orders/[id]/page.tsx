import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageSquare } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { formatDate, formatUGX } from "@/lib/utils";
import {
  OrderCoordinationPanel,
  type OrderChangeItem,
} from "@/components/domain/OrderCoordinationPanel";

export default async function MerchantOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const admin = createAdminClient();

  const { data: order } = await admin
    .from("orders")
    .select(
      "*, businesses(id, owner_profile_id, physical_address), purchase_requests(title), profiles:customer_id(full_name, phone)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!order) notFound();

  const biz = (Array.isArray(order.businesses) ? order.businesses[0] : order.businesses) as {
    id: string;
    owner_profile_id: string;
    physical_address?: string;
  } | null;

  if (auth.profile.role === "merchant" && biz?.owner_profile_id !== auth.userId) {
    notFound();
  }

  const { data: changes } = await admin
    .from("order_change_requests")
    .select("*")
    .eq("order_id", order.id)
    .order("created_at", { ascending: false });

  const req = (
    Array.isArray(order.purchase_requests) ? order.purchase_requests[0] : order.purchase_requests
  ) as { title?: string } | null;
  const cust = (Array.isArray(order.profiles) ? order.profiles[0] : order.profiles) as {
    full_name?: string;
    phone?: string | null;
  } | null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/app/business/orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626] hover:underline dark:text-[#EF4444]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Confirmed Orders
          </Link>
          <h1 className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">
            {req?.title ?? "Confirmed Order"}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Confirmed {formatDate(order.created_at)} · Customer: {cust?.full_name || "Customer"}
            {cust?.phone ? ` (${cust.phone})` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={order.status === "completed" ? "success" : "info"}>
            {order.status.replace(/_/g, " ")}
          </Badge>
          {order.conversation_id ? (
            <Link
              href={`/app/business/messages/${order.conversation_id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#111827] px-3.5 text-xs font-medium text-white hover:bg-[#1F2937] dark:bg-[#222631]"
            >
              <MessageSquare className="h-3.5 w-3.5" /> Message Customer
            </Link>
          ) : null}
        </div>
      </div>

      <Card className="border border-[#27272A] bg-[#111827] text-white">
        <CardContent className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-red-300">
              Agreed Order Terms
            </p>
            <p className="mt-1 text-sm font-medium">
              Customer: {cust?.full_name || "Verified Buyer"}
            </p>
            <p className="text-xs text-gray-300">
              Agreed Delivery Fee: {formatUGX(order.accepted_delivery_fee_ugx)}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs uppercase tracking-wider text-gray-300">Accepted Total</p>
            <p className="text-3xl font-bold tabular-nums">
              {formatUGX(order.accepted_total_ugx)}
            </p>
          </div>
        </CardContent>
      </Card>

      <OrderCoordinationPanel
        orderId={order.id}
        viewerRole="merchant"
        currentUserId={auth.userId}
        orderStatus={order.status}
        fulfillmentMethod={order.fulfillment_method}
        deliveryAddress={order.delivery_address}
        pickupLocation={order.pickup_location}
        scheduledDate={order.scheduled_date}
        timeSlot={order.time_slot}
        merchantConfirmed={order.merchant_schedule_confirmed}
        acceptedDeliveryFeeUgx={Number(order.accepted_delivery_fee_ugx)}
        defaultPickupLocation={biz?.physical_address}
        changes={(changes as OrderChangeItem[]) ?? []}
      />
    </div>
  );
}
