import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ensurePlatformWallet,
  getPlatformCommissionRate,
  processMerchantPayoutAction,
  resolveEscrowDisputeAction,
  updatePlatformCommissionRateAction,
  verifyCustomerTopupAction,
  verifyOrderPaymentAction,
} from "@/modules/wallets/actions";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function AdminWalletPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const feeRate = await getPlatformCommissionRate();
  const feePercent = Math.round(feeRate * 10000) / 100;
  const platformWallet = await ensurePlatformWallet();

  const [
    { data: pendingTopups },
    { data: pendingOrderPays },
    { data: disputedOrders },
    { data: pendingPayouts },
    { data: feeTxs },
  ] = await Promise.all([
    admin
      .from("wallet_transactions")
      .select("id, amount_ugx, provider, provider_reference, created_at, wallets(profiles(full_name, email))")
      .eq("tx_type", "topup")
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
    admin
      .from("order_payments")
      .select("id, gross_amount_ugx, platform_fee_ugx, merchant_net_ugx, payment_method, provider_reference, created_at, businesses(name)")
      .eq("status", "pending_verification")
      .order("created_at", { ascending: true }),
    admin
      .from("order_payments")
      .select("id, gross_amount_ugx, platform_fee_ugx, merchant_net_ugx, payment_method, created_at, businesses(name), purchase_requests(title)")
      .eq("status", "disputed")
      .order("updated_at", { ascending: true }),
    admin
      .from("payout_requests")
      .select("*, businesses(name)")
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
    admin
      .from("wallet_transactions")
      .select("id, amount_ugx, description, created_at")
      .eq("wallet_id", platformWallet.id)
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
          Platform Wallet &amp; Payouts
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Platform fee earnings ({feePercent}% commission), customer wallet top-ups, escrow disputes, and merchant withdrawals.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="bg-gradient-to-r from-[#111827] via-[#1E3A8A] to-[#2563EB] text-white">
          <CardContent className="p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
              Admin / Platform Wallet Balance
            </p>
            <p className="mt-1 text-3xl font-bold tabular-nums">
              {formatUGX(platformWallet.available_balance_ugx)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-t-2 border-t-emerald-500">
          <CardContent className="p-6">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Total Platform Fees Earned
            </p>
            <p className="mt-1 text-3xl font-bold tabular-nums text-[var(--text-primary)]">
              {formatUGX(platformWallet.total_earned_ugx)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-t-2 border-t-[#F59E0B] sm:col-span-2 lg:col-span-1">
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Platform Commission Rate
            </p>
            <ActionForm
              action={async (fd: FormData) => {
                "use server";
                return updatePlatformCommissionRateAction(Number(fd.get("rate_percent")));
              }}
              successTitle="Commission rate updated"
              successDescription="New orders will use the updated platform fee rate."
              className="mt-2 flex items-center gap-2"
            >
              <input
                name="rate_percent"
                type="number"
                min="0"
                max="30"
                step="0.5"
                defaultValue={feePercent}
                aria-label="Platform commission percentage"
                className="h-9 w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm font-semibold text-[var(--text-primary)]"
              />
              <span className="text-sm font-medium text-[var(--text-secondary)]">%</span>
              <ActionSubmitButton size="sm">Update Fee</ActionSubmitButton>
            </ActionForm>
          </CardContent>
        </Card>
      </div>

      {/* Escrow Disputes */}
      <Card className={(disputedOrders ?? []).length > 0 ? "border-amber-400/60" : ""}>
        <CardHeader>
          <CardTitle>Escrow Disputes ({(disputedOrders ?? []).length})</CardTitle>
        </CardHeader>
        <CardContent>
          {(disputedOrders ?? []).length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No active escrow disputes.</p>
          ) : (
            <div className="space-y-3">
              {(disputedOrders ?? []).map((op) => {
                const biz = (Array.isArray(op.businesses) ? op.businesses[0] : op.businesses) as { name?: string } | null;
                const req = (Array.isArray(op.purchase_requests) ? op.purchase_requests[0] : op.purchase_requests) as { title?: string } | null;
                return (
                  <div
                    key={op.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300/60 bg-amber-50/40 p-3.5 text-sm dark:border-amber-700/50 dark:bg-amber-950/20"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {req?.title ?? "Disputed Order"} · {formatUGX(op.gross_amount_ugx)}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Seller: {biz?.name ?? "Merchant"} (Net: {formatUGX(op.merchant_net_ugx)}, Fee: {formatUGX(op.platform_fee_ugx)}) · {formatDate(op.created_at)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <ActionForm
                        action={async () => {
                          "use server";
                          return resolveEscrowDisputeAction({
                            orderPaymentId: op.id,
                            decision: "refund_customer",
                          });
                        }}
                        successTitle="Customer refunded"
                        successDescription="Full amount has been returned to the customer's wallet."
                      >
                        <ActionSubmitButton variant="danger" size="sm">
                          Refund to Customer Wallet
                        </ActionSubmitButton>
                      </ActionForm>
                      <ActionForm
                        action={async () => {
                          "use server";
                          return resolveEscrowDisputeAction({
                            orderPaymentId: op.id,
                            decision: "release_merchant",
                          });
                        }}
                        successTitle="Funds released to merchant"
                        successDescription="Net payout credited to merchant and platform fee collected."
                      >
                        <ActionSubmitButton size="sm">
                          Release to Merchant
                        </ActionSubmitButton>
                      </ActionForm>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pending Customer Top-ups */}
      <Card>
        <CardHeader>
          <CardTitle>Pending Customer Wallet Top-Ups ({(pendingTopups ?? []).length})</CardTitle>
        </CardHeader>
        <CardContent>
          {(pendingTopups ?? []).length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No pending customer top-ups.</p>
          ) : (
            <div className="space-y-3">
              {(pendingTopups ?? []).map((t) => {
                const w = t.wallets as { profiles?: { full_name?: string; email?: string } | null } | null;
                return (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {formatUGX(t.amount_ugx)} · {w?.profiles?.full_name || w?.profiles?.email || "Customer"}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {t.provider} · Ref: <strong>{t.provider_reference}</strong> · {formatDate(t.created_at)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <ActionForm
                        action={async () => {
                          "use server";
                          return verifyCustomerTopupAction(t.id, "completed");
                        }}
                        successTitle="Top-up approved"
                        successDescription="Customer wallet has been credited."
                      >
                        <ActionSubmitButton size="sm" className="bg-emerald-600 hover:bg-emerald-700">
                          Approve &amp; Credit
                        </ActionSubmitButton>
                      </ActionForm>
                      <ActionForm
                        action={async () => {
                          "use server";
                          return verifyCustomerTopupAction(t.id, "failed");
                        }}
                        successTitle="Top-up rejected"
                      >
                        <ActionSubmitButton variant="outline" size="sm" className="text-red-600">
                          Reject
                        </ActionSubmitButton>
                      </ActionForm>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pending Order Payments */}
      <Card>
        <CardHeader>
          <CardTitle>Pending Order Escrow Payments ({(pendingOrderPays ?? []).length})</CardTitle>
        </CardHeader>
        <CardContent>
          {(pendingOrderPays ?? []).length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No pending order payments.</p>
          ) : (
            <div className="space-y-3">
              {(pendingOrderPays ?? []).map((op) => {
                const biz = op.businesses as { name?: string } | null;
                return (
                  <div
                    key={op.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {formatUGX(op.gross_amount_ugx)} → Seller: {biz?.name ?? "Merchant"} (Net: {formatUGX(op.merchant_net_ugx)}, Fee: {formatUGX(op.platform_fee_ugx)})
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {op.payment_method} · Ref: <strong>{op.provider_reference}</strong> · {formatDate(op.created_at)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <ActionForm
                        action={async () => {
                          "use server";
                          return verifyOrderPaymentAction(op.id, "held_in_escrow");
                        }}
                        successTitle="Payment verified into Escrow"
                        successDescription="Merchant has been notified to proceed with delivery."
                      >
                        <ActionSubmitButton size="sm">Verify into Escrow</ActionSubmitButton>
                      </ActionForm>
                      <ActionForm
                        action={async () => {
                          "use server";
                          return verifyOrderPaymentAction(op.id, "refunded");
                        }}
                        successTitle="Payment rejected"
                      >
                        <ActionSubmitButton variant="outline" size="sm" className="text-red-600">
                          Reject
                        </ActionSubmitButton>
                      </ActionForm>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pending Merchant Payouts */}
      <Card>
        <CardHeader>
          <CardTitle>Pending Merchant Withdrawals ({(pendingPayouts ?? []).length})</CardTitle>
        </CardHeader>
        <CardContent>
          {(pendingPayouts ?? []).length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No pending merchant withdrawals.</p>
          ) : (
            <div className="space-y-3">
              {(pendingPayouts ?? []).map((p) => {
                const biz = p.businesses as { name?: string } | null;
                return (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {biz?.name ?? "Merchant"} · {formatUGX(p.amount_ugx)}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {p.payout_method.replace(/_/g, " ")} · {p.account_number} ({p.account_name}) · {formatDate(p.created_at)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <ActionForm
                        action={async (fd: FormData) => {
                          "use server";
                          return processMerchantPayoutAction({
                            payoutId: p.id,
                            decision: "paid",
                            providerReference: String(fd.get("ref") || ""),
                          });
                        }}
                        successTitle="Withdrawal marked paid"
                        successDescription="Merchant has been notified."
                        className="flex items-center gap-2"
                      >
                        <input
                          name="ref"
                          required
                          placeholder="MoMo/Bank Ref"
                          className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs"
                        />
                        <ActionSubmitButton size="sm" className="bg-emerald-600 hover:bg-emerald-700">
                          Mark Paid
                        </ActionSubmitButton>
                      </ActionForm>
                      <ActionForm
                        action={async () => {
                          "use server";
                          return processMerchantPayoutAction({
                            payoutId: p.id,
                            decision: "rejected",
                            adminNotes: "Could not verify destination account.",
                          });
                        }}
                        successTitle="Withdrawal rejected & refunded"
                        successDescription="Funds returned to the merchant's available balance."
                      >
                        <ActionSubmitButton variant="outline" size="sm" className="text-red-600">
                          Reject &amp; Refund
                        </ActionSubmitButton>
                      </ActionForm>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Platform Fee Ledger */}
      <Card>
        <CardHeader>
          <CardTitle>Platform Fee Ledger</CardTitle>
        </CardHeader>
        <CardContent>
          {(feeTxs ?? []).length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No platform commission credits yet.</p>
          ) : (
            <div className="space-y-2">
              {(feeTxs ?? []).map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">{tx.description}</p>
                    <p className="text-xs text-[var(--text-muted)]">{formatDate(tx.created_at)}</p>
                  </div>
                  <Badge tone="success">+{formatUGX(tx.amount_ugx)}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
