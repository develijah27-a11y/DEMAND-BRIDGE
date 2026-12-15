import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, MessageSquare, ShieldCheck } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseQuotationNotes } from "@/lib/quotation-photos";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatDate, formatUGX } from "@/lib/utils";
import { ConfirmPurchaseButton } from "./ConfirmPurchaseButton";
import { ReviewSellerCard } from "./ReviewSellerCard";

export default async function CustomerOfferDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const auth = await requireRole(["customer", "admin", "owner"]);
  const supabase = await createClient();
  const admin = createAdminClient();

  const { data: quote } = await supabase
    .from("quotations")
    .select(
      "*, quotation_items(*), businesses(id, name, verification_status, primary_phone, physical_address), purchase_requests(id, customer_id, title, budget_max_ugx)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!quote) notFound();

  const req = (Array.isArray(quote.purchase_requests)
    ? quote.purchase_requests[0]
    : quote.purchase_requests) as {
    id: string;
    customer_id: string;
    title: string;
    budget_max_ugx?: number | null;
  } | null;

  if (req && auth.profile.role === "customer" && req.customer_id !== auth.userId) {
    notFound();
  }

  const biz = (Array.isArray(quote.businesses) ? quote.businesses[0] : quote.businesses) as {
    id: string;
    name: string;
    verification_status: string;
    primary_phone?: string;
    physical_address?: string;
  } | null;

  const items = Array.isArray(quote.quotation_items)
    ? (quote.quotation_items as Array<{
        id: string;
        item_name: string;
        quantity: number;
        unit_price_ugx: number;
        total_price_ugx: number;
      }>)
    : [];

  const { note, photos } = parseQuotationNotes(quote.additional_notes);
  let signedPhotoUrls: Array<{ name: string; url: string }> = [];
  if (photos.length > 0) {
    const { data: signed } = await admin.storage
      .from("demandbridge-uploads")
      .createSignedUrls(
        photos.map((p) => p.storage_path),
        3600
      );
    signedPhotoUrls = (signed ?? [])
      .map((s, idx) => (s.signedUrl ? { name: photos[idx]?.file_name || "Product photo", url: s.signedUrl } : null))
      .filter((x): x is { name: string; url: string } => Boolean(x));
  }

  const [{ data: conv }, { data: orderPay }, { data: custWallet }, { data: outcome }] = await Promise.all([
    admin
      .from("conversations")
      .select("id")
      .eq("lead_id", quote.lead_id)
      .maybeSingle(),
    admin
      .from("order_payments")
      .select("status")
      .eq("quotation_id", quote.id)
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
      .eq("selected_quotation_id", quote.id)
      .maybeSingle<{ id: string; status: string }>(),
  ]);

  const { data: existingReview } =
    outcome?.id
      ? await admin
          .from("reviews")
          .select("rating, comment")
          .eq("transaction_outcome_id", outcome.id)
          .maybeSingle<{ rating: number; comment: string | null }>()
      : { data: null };

  const orderPaymentStatus = orderPay?.status ?? null;
  const walletBalanceUgx = Number(custWallet?.available_balance_ugx ?? 0);
  const isConfirmed = quote.status === "selected";
  const isRejected = quote.status === "rejected";
  const isConfirmedSale = outcome?.status === "confirmed_sale";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/app/customer/offers"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#356AE6] hover:underline dark:text-[#8FB0FF]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Offers Received
          </Link>
          <h1 className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">{quote.title}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            For request: <span className="font-medium text-[var(--text-primary)]">{req?.title ?? "Your Request"}</span>
          </p>
        </div>
        <Badge tone={isConfirmed ? "success" : isRejected ? "neutral" : "gold"}>
          {isConfirmed ? "Purchase Confirmed" : isRejected ? "Not Selected" : "Offer Open"}
        </Badge>
      </div>

      {/* Price Summary Banner */}
      <Card className="border-[#356AE6]/30 bg-gradient-to-r from-[#111827] via-[#1E3A8A] to-[#2563EB] text-white">
        <CardContent className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{biz?.name ?? "Verified Business"}</span>
              {biz?.verification_status === "verified" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-200">
                  <ShieldCheck className="h-3.5 w-3.5" /> Verified
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-blue-100">
              Delivery: {quote.delivery_timeline} · Valid until {formatDate(quote.valid_until)}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs uppercase tracking-wider text-blue-200">Total Offer Price</p>
            <p className="text-3xl font-bold tabular-nums">{formatUGX(quote.total_ugx)}</p>
          </div>
        </CardContent>
      </Card>

      {/* Price Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Price Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5"
            >
              <div>
                <p className="font-medium text-[var(--text-primary)]">{item.item_name}</p>
                <p className="text-xs text-[var(--text-muted)]">
                  Qty: {item.quantity} × {formatUGX(item.unit_price_ugx)}
                </p>
              </div>
              <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                {formatUGX(item.total_price_ugx)}
              </span>
            </div>
          ))}

          {quote.delivery_fee_ugx > 0 ? (
            <div className="flex items-center justify-between text-[var(--text-secondary)]">
              <span>Delivery Fee</span>
              <span className="tabular-nums">{formatUGX(quote.delivery_fee_ugx)}</span>
            </div>
          ) : null}

          {quote.labour_fee_ugx > 0 ? (
            <div className="flex items-center justify-between text-[var(--text-secondary)]">
              <span>Labour / Installation Fee</span>
              <span className="tabular-nums">{formatUGX(quote.labour_fee_ugx)}</span>
            </div>
          ) : null}

          <div className="flex items-center justify-between pt-2 text-base font-bold text-[var(--text-primary)]">
            <span>Total</span>
            <span className="tabular-nums">{formatUGX(quote.total_ugx)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Product Photos (if uploaded by merchant for goods) */}
      {signedPhotoUrls.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Product Photos from Seller</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {signedPhotoUrls.map((photo, idx) => (
              <a
                key={idx}
                href={photo.url}
                target="_blank"
                rel="noreferrer"
                className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.name}
                  className="h-48 w-full object-cover transition-transform duration-200 hover:scale-[1.02]"
                />
              </a>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Details & Note */}
      {(note || quote.description || quote.warranty_terms) ? (
        <Card>
          <CardHeader>
            <CardTitle>Seller Notes &amp; Terms</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-[var(--text-secondary)]">
            {note || quote.description ? <p>{note || quote.description}</p> : null}
            {quote.warranty_terms ? (
              <p className="text-xs text-[var(--text-muted)]">
                <strong>Warranty:</strong> {quote.warranty_terms}
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {/* Confirm Purchase / Escrow Release Action */}
      {isConfirmed ? (
        <div className="space-y-4">
          <Card className="border-emerald-300 bg-emerald-50/70 dark:border-emerald-800/60 dark:bg-emerald-950/30">
            <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="font-semibold text-emerald-950 dark:text-emerald-100">
                    Purchase Confirmed with {biz?.name}
                  </p>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300">
                    {biz?.primary_phone ? `Seller phone: ${biz.primary_phone}` : "You can message the seller directly below."}
                  </p>
                </div>
              </div>
              {conv ? (
                <Link
                  href={`/app/customer/messages/${conv.id}`}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#356AE6] px-4 text-sm font-medium text-white hover:bg-[#2656C9]"
                >
                  <MessageSquare className="h-4 w-4" /> Chat with Seller
                </Link>
              ) : null}
            </CardContent>
          </Card>

          {(orderPaymentStatus === "held_in_escrow" ||
            orderPaymentStatus === "disputed" ||
            orderPaymentStatus === "refunded") ? (
            <ConfirmPurchaseButton
              quotationId={quote.id}
              totalUgx={quote.total_ugx}
              walletBalanceUgx={walletBalanceUgx}
              orderPaymentStatus={orderPaymentStatus}
            />
          ) : null}

          {isConfirmedSale && auth.profile.role === "customer" ? (
            <ReviewSellerCard
              quotationId={quote.id}
              businessName={biz?.name ?? "Seller"}
              existingRating={existingReview?.rating ?? null}
              existingComment={existingReview?.comment ?? null}
            />
          ) : null}
        </div>
      ) : !isRejected ? (
        <ConfirmPurchaseButton
          quotationId={quote.id}
          totalUgx={quote.total_ugx}
          walletBalanceUgx={walletBalanceUgx}
          orderPaymentStatus={orderPaymentStatus}
        />
      ) : null}
    </div>
  );
}
