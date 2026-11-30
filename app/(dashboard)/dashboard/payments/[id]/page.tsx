import { ArrowLeft, CreditCard, ExternalLink, ListChecks, Package } from "lucide-react";
import Link from "next/link";

import { OrderStatusBadge } from "@/components/crm/crm-badges";
import {
  PaymentMethodBadge,
  PaymentStatusBadge,
} from "@/components/payments/payment-badges";
import { PaymentSimulateActions } from "@/components/payments/payment-simulate-actions";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { rethrowNotFound } from "@/lib/api/page-errors";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { formatCurrency, formatDateTime } from "@/lib/format";
import {
  buildPaymentInstructions,
  getPaymentById,
  getPaymentConfig,
} from "@/lib/services/payments";

export const dynamic = "force-dynamic";
export const metadata = { title: "Detail pembayaran" };

const EVENT_TYPE_LABELS: Record<string, string> = {
  created: "Transaksi dibuat",
  callback: "Webhook / callback",
  simulate: "Simulasi sandbox",
  reconcile: "Rekonsiliasi",
  expire: "Kedaluwarsa otomatis",
  anomaly: "Anomali (perlu refund)",
};

export default async function PaymentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const payment = await getPaymentById(id).catch(rethrowNotFound);
  const config = getPaymentConfig();
  const instructions = buildPaymentInstructions(
    payment.method,
    payment.externalId,
    payment.amount,
    config,
  );

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/payments"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke daftar pembayaran
      </Link>

      <PageHeader
        eyebrow={`${payment.provider} · ${formatDateTime(payment.createdAt)}`}
        title={payment.externalId}
        description={`Transaksi untuk pesanan ${payment.orderNumber}.`}
        action={<PaymentStatusBadge status={payment.status} />}
      />

      {payment.status === "pending" &&
        new Date(payment.expiresAt).getTime() <= Date.now() && (
          <Alert tone="warning" title="Transaksi melewati batas waktu">
            Jalankan rekonsiliasi untuk menutup transaksi dan mengembalikan stok
            pesanan yang masih terkunci.
          </Alert>
        )}

      {payment.failureReason && payment.status !== "paid" && (
        <Alert tone="danger" title="Catatan kegagalan">
          {payment.failureReason}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-brand-600" /> Ringkasan transaksi
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-slate-400">Nominal</p>
                <p className="text-lg font-bold text-slate-900">
                  {formatCurrency(payment.amount)}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-slate-400">Metode</p>
                <div className="mt-1">
                  <PaymentMethodBadge method={payment.method} />
                </div>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-slate-400">Pesanan</p>
                <Link
                  href={`/dashboard/crm/orders/${payment.orderId}`}
                  className="font-semibold text-brand-700 hover:underline"
                >
                  {payment.orderNumber}
                </Link>
                <div className="mt-1">
                  <OrderStatusBadge status={payment.order.status} />
                </div>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-slate-400">Pelanggan</p>
                <p className="font-medium text-slate-800">
                  {payment.customer?.name ?? "—"}
                </p>
                <p className="text-xs text-slate-500">
                  {payment.customer?.email ?? ""}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-slate-400">Dibuat</p>
                <p className="text-slate-700">{formatDateTime(payment.createdAt)}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-slate-400">Kedaluwarsa</p>
                <p className="text-slate-700">{formatDateTime(payment.expiresAt)}</p>
              </div>
              {payment.paidAt && (
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">Dibayar</p>
                  <p className="text-emerald-700">{formatDateTime(payment.paidAt)}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-brand-600" /> Jejak audit
              </CardTitle>
              <CardDescription>
                Callback provider, simulasi, dan rekonsiliasi tercatat lengkap.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {payment.events.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada event.</p>
              ) : (
                <ol className="space-y-3">
                  {payment.events.map((event) => (
                    <li
                      key={event.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/60 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-800">
                          {EVENT_TYPE_LABELS[event.type] ?? event.type}
                        </p>
                        <PaymentStatusBadge status={event.status} />
                      </div>
                      {event.message && (
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {event.message}
                        </p>
                      )}
                      <p className="mt-1.5 text-[11px] text-slate-400">
                        {formatDateTime(event.createdAt)}
                        {event.signatureValid === true && " · signature valid"}
                        {event.signatureValid === false && " · signature tidak valid"}
                        {event.idempotent && " · idempoten"}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-4 w-4 text-brand-600" /> Instruksi pembayaran
              </CardTitle>
              <CardDescription>{PAYMENT_METHOD_LABELS[payment.method]}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">{instructions.title}</p>

              {instructions.vaNumber && (
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <p className="text-[11px] text-slate-500">
                    {instructions.method === "bank_transfer"
                      ? "Nomor rekening"
                      : "Nomor Virtual Account"}
                  </p>
                  <p className="font-mono text-base font-bold tracking-wide text-slate-900">
                    {instructions.vaNumber}
                  </p>
                  {instructions.accountName && (
                    <p className="text-[11px] text-slate-500">
                      a.n. {instructions.accountName}
                    </p>
                  )}
                </div>
              )}

              {instructions.qrPayload && (
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <p className="text-[11px] text-slate-500">Payload QRIS (simulasi)</p>
                  <p className="break-all font-mono text-[11px] text-slate-700">
                    {instructions.qrPayload}
                  </p>
                </div>
              )}

              {instructions.walletPhone && (
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <p className="text-[11px] text-slate-500">
                    {instructions.walletCode} tujuan
                  </p>
                  <p className="font-mono text-base font-bold text-slate-900">
                    {instructions.walletPhone}
                  </p>
                </div>
              )}

              <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
                {instructions.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>

              {payment.paymentUrl && (
                <a
                  href={payment.paymentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonClasses({ variant: "outline", size: "sm" })}
                >
                  <ExternalLink className="h-4 w-4" /> Buka halaman pembayaran
                </a>
              )}
            </CardContent>
          </Card>

          {config.simulationEnabled && payment.status === "pending" && (
            <Card>
              <CardHeader>
                <CardTitle>Simulasi sandbox</CardTitle>
                <CardDescription>
                  Menempuh verifikasi webhook & rekonsiliasi yang sama dengan
                  produksi.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <PaymentSimulateActions externalId={payment.externalId} />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
