import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensureCustomerWallet } from "@/modules/wallets/actions";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatDate, formatUGX } from "@/lib/utils";
import { TopupForm } from "./TopupForm";

export default async function CustomerWalletPage() {
  const auth = await requireRole(["customer", "admin", "owner"]);
  let wallet = null;
  let transactions: Array<{
    id: string;
    tx_type: string;
    amount_ugx: number;
    description: string;
    status: string;
    created_at: string;
  }> = [];

  try {
    wallet = await ensureCustomerWallet(auth.userId);
    const admin = createAdminClient();
    const { data } = await admin
      .from("wallet_transactions")
      .select("id, tx_type, amount_ugx, description, status, created_at")
      .eq("wallet_id", wallet.id)
      .order("created_at", { ascending: false })
      .limit(30);
    transactions = data ?? [];
  } catch {
    wallet = null;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">My Wallet</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Top up your DemandBridge Wallet to pay for offers safely with Escrow protection.
        </p>
      </div>

      <Card className="bg-gradient-to-r from-[#111827] via-[#1E3A8A] to-[#2563EB] text-white">
        <CardContent className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
              Available Wallet Balance
            </p>
            <p className="mt-1 text-3xl font-bold tabular-nums">
              {formatUGX(wallet?.available_balance_ugx ?? 0)}
            </p>
          </div>
          <p className="max-w-xs text-xs text-blue-100">
            When you pay for an order, your money is protected in Escrow until you confirm delivery.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Top Up Wallet (MTN MoMo / Airtel Money / Bank)</CardTitle>
        </CardHeader>
        <CardContent>
          <TopupForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Wallet Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          {transactions.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No wallet transactions yet.</p>
          ) : (
            <div className="space-y-2.5">
              {transactions.map((t) => (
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
                    <Badge tone={t.status === "completed" ? "success" : t.status === "pending" ? "warning" : "danger"}>
                      {t.status}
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
