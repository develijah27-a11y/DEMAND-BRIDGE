import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensureMerchantWallet, getPlatformCommissionRate } from "@/modules/wallets/actions";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { formatStatusLabel, getPaymentStatusMeta } from "@/lib/status";
import { formatDate, formatUGX } from "@/lib/utils";
import { PayoutForm } from "./PayoutForm";

export default async function MerchantWalletPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const admin = createAdminClient();

  const { data: biz } = await admin
    .from("businesses")
    .select("id, name")
    .eq("owner_profile_id", auth.userId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!biz) {
    return (
      <EmptyState
        title="Register your business first"
        description="Set up your business profile before accessing your Business Wallet."
        action={
          <Link
            href="/app/business/profile"
            className="rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-medium text-white"
          >
            Create Business Profile
          </Link>
        }
      />
    );
  }

  const feeRate = await getPlatformCommissionRate();
  const wallet = await ensureMerchantWallet(biz.id);
  const [{ data: transactions }, { data: payouts }] = await Promise.all([
    admin
      .from("wallet_transactions")
      .select("id, tx_type, amount_ugx, description, status, created_at")
      .eq("wallet_id", wallet.id)
      .order("created_at", { ascending: false })
      .limit(30),
    admin
      .from("payout_requests")
      .select("*")
      .eq("business_id", biz.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Business Wallet"
        description={`Receive customer order payments safely. After delivery is confirmed, DemandBridge deducts a ${Math.round(feeRate * 100)}% platform fee and credits ${Math.round((1 - feeRate) * 100)}% to your Available Balance.`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Available to Withdraw"
          value={formatUGX(wallet.available_balance_ugx)}
          tone="brand"
        />
        <StatCard
          label="Held in Escrow"
          value={formatUGX(wallet.escrow_balance_ugx)}
          tone={wallet.escrow_balance_ugx > 0 ? "attention" : "default"}
        />
        <StatCard
          label="Total Sales Earned"
          value={formatUGX(wallet.total_earned_ugx)}
        />
        <StatCard
          label="Platform Fees Deducted"
          value={formatUGX(wallet.total_fees_paid_ugx)}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Withdraw Funds (MTN MoMo / Airtel Money / Bank)</CardTitle>
        </CardHeader>
        <CardContent>
          <PayoutForm availableBalance={wallet.available_balance_ugx} />
        </CardContent>
      </Card>

      {(payouts ?? []).length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Withdrawal Requests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(payouts ?? []).map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] p-3 text-sm"
              >
                <div>
                  <p className="font-medium text-[var(--text-primary)]">
                    {formatUGX(p.amount_ugx)} → {formatStatusLabel(p.payout_method)} ({p.account_number})
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {p.account_name} · {formatDate(p.created_at)}
                    {p.provider_reference ? ` · Ref: ${p.provider_reference}` : ""}
                  </p>
                </div>
                <Badge tone={getPaymentStatusMeta(p.status).tone}>
                  {getPaymentStatusMeta(p.status).label}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Wallet Ledger</CardTitle>
        </CardHeader>
        <CardContent>
          {(transactions ?? []).length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No wallet activity yet.</p>
          ) : (
            <div className="space-y-2.5">
              {(transactions ?? []).map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">{t.description}</p>
                    <p className="text-xs text-[var(--text-muted)]">{formatDate(t.created_at)}</p>
                  </div>
                  <div className="text-right">
                    <p
                      className={`font-semibold tabular-nums ${
                        t.amount_ugx >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {t.amount_ugx >= 0 ? "+" : ""}
                      {formatUGX(t.amount_ugx)}
                    </p>
                    <Badge tone={getPaymentStatusMeta(t.status).tone}>
                      {getPaymentStatusMeta(t.status).label}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
