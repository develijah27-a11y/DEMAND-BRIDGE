import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ensurePlatformWallet,
  getPlatformCommissionRate,
  processMerchantPayoutAction,
  verifyCustomerTopupAction,
  verifyOrderPaymentAction,
} from "@/modules/wallets/actions";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function AdminWalletPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const feeRate = await getPlatformCommissionRate();
  const platformWallet = await ensurePlatformWallet();

  const [
    { data: pendingTopups },
    { data: pendingOrderPays },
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
          Platform fee earnings ({Math.round(feeRate * 100)}% commission), customer wallet top-ups, escrow order payments, and merchant withdrawals.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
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
      </div>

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
                      <form action={async () => { "use server"; await verifyCustomerTopupAction(t.id, "completed"); }}>
                        <button type="submit" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700">
                          Approve &amp; Credit
                        </button>
                      </form>
                      <form action={async () => { "use server"; await verifyCustomerTopupAction(t.id, "failed"); }}>
                        <button type="submit" className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-red-600">
                          Reject
                        </button>
                      </form>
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
                      <form action={async () => { "use server"; await verifyOrderPaymentAction(op.id, "held_in_escrow"); }}>
                        <button type="submit" className="rounded-lg bg-[#356AE6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2656C9]">
                          Verify into Escrow
                        </button>
                      </form>
                      <form action={async () => { "use server"; await verifyOrderPaymentAction(op.id, "refunded"); }}>
                        <button type="submit" className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-red-600">
                          Reject
                        </button>
                      </form>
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
                    <div className="flex gap-2">
                      <form
                        action={async (fd: FormData) => {
                          "use server";
                          await processMerchantPayoutAction({
                            payoutId: p.id,
                            decision: "paid",
                            providerReference: String(fd.get("ref") || ""),
                          });
                        }}
                        className="flex items-center gap-2"
                      >
                        <input
                          name="ref"
                          required
                          placeholder="MoMo/Bank Ref"
                          className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
                        />
                        <button type="submit" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700">
                          Mark Paid
                        </button>
                      </form>
                      <form
                        action={async () => {
                          "use server";
                          await processMerchantPayoutAction({
                            payoutId: p.id,
                            decision: "rejected",
                            adminNotes: "Could not verify destination account.",
                          });
                        }}
                      >
                        <button type="submit" className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-red-600">
                          Reject &amp; Refund
                        </button>
                      </form>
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
