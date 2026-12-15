import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageSquare, ShieldCheck } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseQuotationNotes, QUOTATION_PHOTO_LABELS } from "@/lib/quotation-photos";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatDate, formatUGX } from "@/lib/utils";
import {
  OrderCoordinationPanel,
  type OrderChangeItem,
} from "@/components/domain/OrderCoordinationPanel";
import { ConfirmPurchaseButton } from "@/app/app/customer/offers/[id]/ConfirmPurchaseButton";
import { ReviewSellerCard } from "@/app/app/customer/offers/[id]/ReviewSellerCard";

export default async function CustomerOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const auth = await requireRole(["customer", "admin", "owner"]);
  const admin = createAdminClient();

  const { data: order } = await admin
    .from("orders")
    .select(
      "*, businesses(id, name, verification_status, primary_phone, physical_address), purchase_requests(title), quotations(title, delivery_timeline, warranty_terms, conditions, additional_notes)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!order) notFound();
  if (auth.profile.role === "customer" && order.customer_id !== auth.userId) {
    notFound();
  }

  const [{ data: changes }, { data: orderPay }, { data: custWallet }, { data: outcome }] =
    await Promise.all([
      admin
        .from("order_change_requests")
        .select("*")
        .eq("order_id", order.id)
        .order("created_at", { ascending: false }),
      admin
        .from("order_payments")
        .select("status")
        .eq("quotation_id", order.quotation_id)
        .maybeSingle<{ status: string }>(),
      admin
        .from("wallets")
        .select("available_balance_ugx")
        .eq("owner_type", "customer")
        .eq("profile_id", auth.userId)
        .maybeSingle<{ available_balance_ugx: number }>(),
      admin
        .from("transaction_outcomes")
        .select("id, status")
        .eq("selected_quotation_id", order.quotation_id)
        .maybeSingle<{ id: string; status: string }>(),
    ]);

  const { data: existingReview } = outcome?.id
    ? await admin
        .from("reviews")
        .select("rating, comment")
        .eq("transaction_outcome_id", outcome.id)
        .maybeSingle<{ rating: number; comment: string | null }>()
    : { data: null };

  const biz = (Array.isArray(order.businesses) ? order.businesses[0] : order.businesses) as {
    id: string;
    name: string;
    verification_status: string;
    primary_phone?: string;
    physical_address?: string;
  } | null;

  const req = (
    Array.isArray(order.purchase_requests) ? order.purchase_requests[0] : order.purchase_requests
  ) as { title?: string } | null;

  const quote = (Array.isArray(order.quotations) ? order.quotations[0] : order.quotations) as {
    title?: string;
    delivery_timeline?: string;
    warranty_terms?: string | null;
    conditions?: string | null;
    additional_notes?: string | null;
  } | null;

  const { photos } = parseQuotationNotes(quote?.additional_notes);
  let signedPhotoUrls: Array<{ name: string; label: string; url: string }> = [];
  if (photos.length > 0) {
    const { data: signed } = await admin.storage
      .from("demandbridge-uploads")
      .createSignedUrls(
        photos.map((p) => p.storage_path),
        3600
      );
    signedPhotoUrls = (signed ?? [])
      .map((s, idx) => {
        if (!s.signedUrl) return null;
        const p = photos[idx];
        return {
          name: p?.file_name || "Photo",
          label: p?.label ? QUOTATION_PHOTO_LABELS[p.label] : "Actual available product",
          url: s.signedUrl,
        };
      })
      .filter((x): x is { name: string; label: string; url: string } => Boolean(x));
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/app/customer/orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626] hover:underline dark:text-[#EF4444]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to My Orders
          </Link>
          <h1 className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">
            {req?.title ?? quote?.title ?? "Confirmed Order"}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Ordered {formatDate(order.created_at)} · Seller: {biz?.name ?? "Verified Seller"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={order.status === "completed" ? "success" : "info"}>
            {order.status.replace(/_/g, " ")}
          </Badge>
          {order.conversation_id ? (
            <Link
              href={`/app/customer/messages/${order.conversation_id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#111827] px-3.5 text-xs font-medium text-white hover:bg-[#1F2937] dark:bg-[#222631]"
            >
              <MessageSquare className="h-3.5 w-3.5" /> Message Seller
            </Link>
          ) : null}
        </div>
      </div>

      {/* Deep Charcoal Order Summary */}
      <Card className="border border-[#27272A] bg-[#111827] text-white">
        <CardContent className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{biz?.name}</span>
              {biz?.verification_status === "verified" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" /> Verified Seller
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-gray-300">
              {biz?.primary_phone ? `Phone: ${biz.primary_phone} · ` : ""}
              Delivery Fee Agreed: {formatUGX(order.accepted_delivery_fee_ugx)}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs uppercase tracking-wider text-red-300">Accepted Order Total</p>
            <p className="text-3xl font-bold tabular-nums">
              {formatUGX(order.accepted_total_ugx)}
            </p>
          </div>
        </CardContent>
      </Card>

      {signedPhotoUrls.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Agreed Quotation Photographs</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {signedPhotoUrls.map((p, idx) => (
              <a
                key={idx}
                href={p.url}
                target="_blank"
                rel="noreferrer"
                className="overflow-hidden rounded-xl border border-[var(--border-subtle)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`${p.label}: ${p.name}`} className="h-44 w-full object-cover" />
                <div className="bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]">
                  {p.label}
                </div>
              </a>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <OrderCoordinationPanel
        orderId={order.id}
        viewerRole="customer"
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

      <ConfirmPurchaseButton
        quotationId={order.quotation_id}
        totalUgx={Number(order.accepted_total_ugx)}
        walletBalanceUgx={Number(custWallet?.available_balance_ugx ?? 0)}
        orderPaymentStatus={orderPay?.status ?? null}
      />

      {outcome?.status === "confirmed_sale" && auth.profile.role === "customer" ? (
        <ReviewSellerCard
          quotationId={order.quotation_id}
          businessName={biz?.name ?? "Seller"}
          existingRating={existingReview?.rating ?? null}
          existingComment={existingReview?.comment ?? null}
        />
      ) : null}
    </div>
  );
}
