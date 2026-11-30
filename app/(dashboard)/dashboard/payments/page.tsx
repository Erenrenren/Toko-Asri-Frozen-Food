import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  Search,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import {
  PaymentMethodBadge,
  PaymentStatusBadge,
} from "@/components/payments/payment-badges";
import { PaymentReconcileButton } from "@/components/payments/payment-reconcile-button";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { StatCard } from "@/components/ui/stat-card";
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_TRANSACTION_STATUSES,
} from "@/lib/constants";
import { cn, formatCurrency, formatDateTime } from "@/lib/format";
import { listPayments } from "@/lib/services/payments";
import type {
  PaymentMethod,
  PaymentTransactionStatus,
} from "@/types/domain";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pembayaran" };

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const search =
    typeof params.search === "string" && params.search.trim()
      ? params.search.trim()
      : undefined;
  const status =
    typeof params.status === "string" &&
    (PAYMENT_TRANSACTION_STATUSES as readonly string[]).includes(params.status)
      ? (params.status as PaymentTransactionStatus)
      : undefined;
  const method =
    typeof params.method === "string" &&
    (PAYMENT_METHODS as readonly string[]).includes(params.method)
      ? (params.method as PaymentMethod)
      : undefined;
  const rawPage = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const pageSize = 10;

  const result = await listPayments({
    search,
    status,
    method,
    page,
    pageSize,
    skip: (page - 1) * pageSize,
  });

  const tabQuery = (value?: PaymentTransactionStatus) => {
    const query = new URLSearchParams();
    if (value) query.set("status", value);
    if (search) query.set("search", search);
    if (method) query.set("method", method);
    const text = query.toString();
    return text ? `/dashboard/payments?${text}` : "/dashboard/payments";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Rekonsiliasi keuangan"
        title="Pembayaran & rekonsiliasi"
        description="Pantau transaksi gateway, verifikasi pembayaran, dan sinkronkan status pesanan, stok SCM, serta jurnal ERP tanpa duplikasi."
        action={<PaymentReconcileButton />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total transaksi"
          value={String(result.summary.total)}
          hint={`${result.summary.pending} menunggu · ${result.summary.paid} lunas`}
          icon={CreditCard}
          tone="brand"
        />
        <StatCard
          label="Menunggu pembayaran"
          value={formatCurrency(result.summary.pendingAmount)}
          hint={`${result.summary.pending} transaksi pending`}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Lunas bulan ini"
          value={formatCurrency(result.summary.paidAmountThisMonth)}
          hint={`Total lunas ${formatCurrency(result.summary.paidAmount)}`}
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          label="Perlu tindakan"
          value={String(result.summary.needsAttention)}
          hint="Expired / pesanan belum tersinkron"
          icon={AlertTriangle}
          tone={result.summary.needsAttention > 0 ? "rose" : "slate"}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          href={tabQuery()}
          className={cn(
            "rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
            !status
              ? "bg-brand-600 text-white"
              : "border border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700",
          )}
        >
          Semua
        </Link>
        {PAYMENT_TRANSACTION_STATUSES.map((value) => (
          <Link
            key={value}
            href={tabQuery(value)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
              status === value
                ? "bg-brand-600 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700",
            )}
          >
            {PAYMENT_STATUS_LABELS[value]}
          </Link>
        ))}
      </div>

      <Card>
        <div className="border-b border-slate-100 p-5 sm:p-6">
          <form
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_200px_auto]"
            method="get"
          >
            {status && <input type="hidden" name="status" value={status} />}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                name="search"
                defaultValue={search ?? ""}
                placeholder="Cari ID transaksi, no. pesanan, atau pelanggan..."
                className="input-base pl-9"
              />
            </div>
            <select
              name="method"
              defaultValue={method ?? ""}
              className="input-base"
              aria-label="Metode pembayaran"
            >
              <option value="">Semua metode</option>
              {PAYMENT_METHODS.map((value) => (
                <option key={value} value={value}>
                  {PAYMENT_METHOD_LABELS[value]}
                </option>
              ))}
            </select>
            <button type="submit" className={buttonClasses()}>
              Terapkan
            </button>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            <Badge tone="slate">{result.meta.total} transaksi</Badge>
            <span>·</span>
            <span>Provider: sandbox (mode simulasi aman).</span>
          </div>
        </div>

        {result.items.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="Belum ada transaksi pembayaran"
            description="Transaksi muncul saat pelanggan memilih metode bayar dari portal. Gunakan tombol rekonsiliasi untuk menyinkronkan data lama."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Transaksi</th>
                  <th>Pesanan</th>
                  <th>Pelanggan</th>
                  <th>Metode</th>
                  <th>Status</th>
                  <th className="text-right">Nominal</th>
                  <th>Dibuat</th>
                  <th>Kedaluwarsa</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((payment) => (
                  <tr key={payment.id}>
                    <td>
                      <Link
                        href={`/dashboard/payments/${payment.id}`}
                        className="text-sm font-semibold text-brand-700 hover:underline"
                      >
                        {payment.externalId}
                      </Link>
                      <p className="text-[11px] text-slate-400">
                        {payment.provider}
                      </p>
                    </td>
                    <td>
                      <Link
                        href={`/dashboard/crm/orders/${payment.orderId}`}
                        className="text-sm text-slate-700 hover:text-brand-700"
                      >
                        {payment.orderNumber}
                      </Link>
                    </td>
                    <td className="text-sm text-slate-700">
                      {payment.customer?.name ?? "—"}
                    </td>
                    <td>
                      <PaymentMethodBadge method={payment.method} />
                    </td>
                    <td>
                      <PaymentStatusBadge status={payment.status} />
                    </td>
                    <td className="text-right text-sm font-semibold text-slate-900">
                      {formatCurrency(payment.amount)}
                    </td>
                    <td className="text-xs text-slate-500">
                      {formatDateTime(payment.createdAt)}
                    </td>
                    <td className="text-xs text-slate-500">
                      {formatDateTime(payment.expiresAt)}
                    </td>
                    <td className="text-right">
                      <div className="flex justify-end gap-2">
                        {payment.paymentUrl && (
                          <a
                            href={payment.paymentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className={buttonClasses({
                              variant: "ghost",
                              size: "sm",
                            })}
                          >
                            Bayar
                          </a>
                        )}
                        <Link
                          href={`/dashboard/payments/${payment.id}`}
                          className={buttonClasses({
                            variant: "outline",
                            size: "sm",
                          })}
                        >
                          Detail
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          meta={result.meta}
          basePath="/dashboard/payments"
          query={{ search, status, method }}
        />
      </Card>
    </div>
  );
}
