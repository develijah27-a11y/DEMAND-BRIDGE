import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonVariants } from "@/components/ui/Button";
import { getOrderStatusMeta } from "@/lib/status";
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

  const statusMeta = getOrderStatusMeta(order.status);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        backHref="/app/business/orders"
        backLabel="Back to Confirmed Orders"
        title={req?.title ?? "Confirmed Order"}
        description={`Confirmed ${formatDate(order.created_at)} · Customer: ${cust?.full_name || "Customer"}${cust?.phone ? ` (${cust.phone})` : ""}`}
        badge={<Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>}
        actions={
          order.conversation_id ? (
            <Link
              href={`/app/business/messages/${order.conversation_id}`}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" /> Message Customer
            </Link>
          ) : undefined
        }
      />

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
