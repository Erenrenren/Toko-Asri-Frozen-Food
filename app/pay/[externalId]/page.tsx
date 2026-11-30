import { ArrowLeft, CreditCard, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { OrderStatusBadge } from "@/components/crm/crm-badges";
import {
  PaymentMethodBadge,
  PaymentStatusBadge,
} from "@/components/payments/payment-badges";
import { PaymentSimulateActions } from "@/components/payments/payment-simulate-actions";
import { Alert } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { rethrowNotFound } from "@/lib/api/page-errors";
import { formatCurrency, formatDateTime } from "@/lib/format";
import {
  buildPaymentInstructions,
  getPaymentByExternalId,
  getPaymentConfig,
} from "@/lib/services/payments";
import { verifyPaymentAccessToken } from "@/lib/services/payments/payment.utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pembayaran Pesanan" };

export default async function HostedPaymentPage({
  params,
  searchParams,
}: {
  params: Promise<{ externalId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { externalId } = await params;
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : undefined;

  if (!verifyPaymentAccessToken(externalId, token)) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle>Tautan pembayaran tidak valid</CardTitle>
            <CardDescription>
              Token akses tidak sesuai atau tautan sudah rusak.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert tone="danger">
              Silakan buka kembali halaman pembayaran dari detail pesanan Anda di
              portal pelanggan.
            </Alert>
            <Link
              href="/portal/orders"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"
            >
              <ArrowLeft className="h-4 w-4" /> Ke daftar pesanan saya
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  const payment = await getPaymentByExternalId(externalId).catch(rethrowNotFound);
  const config = getPaymentConfig();
  const instructions = buildPaymentInstructions(
    payment.method,
    payment.externalId,
    payment.amount,
    config,
  );
  const isExpiredByTime =
    payment.status === "pending" &&
    new Date(payment.expiresAt).getTime() <= Date.now();

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
            Toko Asri Frozen Food · Checkout Pembayaran
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {payment.orderNumber}
          </h1>
          <p className="text-xs text-slate-500">
            Referensi transaksi: {payment.externalId}
          </p>
        </div>
        <PaymentStatusBadge status={payment.status} />
      </div>

      {payment.status === "paid" && (
        <Alert tone="success" title="Pembayaran berhasil diterima">
          Pesanan {payment.orderNumber} sudah lunas pada{" "}
          {payment.paidAt ? formatDateTime(payment.paidAt) : "baru saja"} dan
          jurnal ERP telah tercatat otomatis.
        </Alert>
      )}

      {(payment.status === "failed" || payment.status === "expired") && (
        <Alert
          tone="danger"
          title={
            payment.status === "expired"
              ? "Pembayaran kedaluwarsa"
              : "Pembayaran gagal"
          }
        >
          {payment.failureReason ??
            "Transaksi ini sudah tidak berlaku. Stok pesanan dikembalikan jika pesanan dibatalkan."}
        </Alert>
      )}

      {isExpiredByTime && (
        <Alert tone="warning" title="Batas waktu pembayaran telah lewat">
          Transaksi melewati batas waktu {formatDateTime(payment.expiresAt)}.
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-brand-600" /> Ringkasan tagihan
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-400">
              Total tagihan
            </p>
            <p className="text-xl font-bold text-slate-900">
              {formatCurrency(payment.amount)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-400">
              Metode pembayaran
            </p>
            <div className="mt-1">
              <PaymentMethodBadge method={payment.method} />
            </div>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-400">
              Status pesanan
            </p>
            <div className="mt-1">
              <OrderStatusBadge status={payment.order.status} />
            </div>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-400">
              Batas waktu bayar
            </p>
            <p className="font-medium text-slate-700">
              {formatDateTime(payment.expiresAt)}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{instructions.title}</CardTitle>
          <CardDescription>
            Ikuti instruksi berikut untuk menyelesaikan pembayaran.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-slate-700">
          {instructions.vaNumber && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">
                Nomor Virtual Account ({instructions.bankCode ?? "VA"})
              </p>
              <p className="mt-0.5 font-mono text-lg font-bold tracking-wider text-slate-900">
                {instructions.vaNumber}
              </p>
            </div>
          )}

          {instructions.bankName && !instructions.vaNumber && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p className="text-xs text-slate-500">{instructions.bankName}</p>
              {instructions.accountName && (
                <p className="text-xs font-medium text-slate-700">
                  a.n. {instructions.accountName}
                </p>
              )}
            </div>
          )}

          {instructions.qrPayload && (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
              <p className="text-xs font-semibold text-slate-600">
                Payload QRIS (Mode Sandbox)
              </p>
              <p className="mt-1 break-all font-mono text-xs text-slate-700">
                {instructions.qrPayload}
              </p>
            </div>
          )}

          {instructions.walletCode && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">
                Tujuan E-Wallet ({instructions.walletCode})
              </p>
              <p className="mt-0.5 font-mono text-base font-bold text-slate-900">
                {instructions.walletPhone}
              </p>
            </div>
          )}

          <ol className="list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-slate-600">
            {instructions.steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {payment.status === "pending" && config.simulationEnabled && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-brand-600" /> Simulasi
              Pembayaran Sandbox
            </CardTitle>
            <CardDescription>
              Setiap aksi mengirim webhook bertanda tangan HMAC-SHA256 dan
              otomatis menyinkronkan pesanan, stok SCM, serta jurnal ERP.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PaymentSimulateActions
              externalId={payment.externalId}
              token={token}
            />
          </CardContent>
        </Card>
      )}

      <div>
        <Link
          href={`/portal/orders/${payment.orderId}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke detail pesanan
        </Link>
      </div>
    </main>
  );
}
