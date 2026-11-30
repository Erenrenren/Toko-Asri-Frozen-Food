import { ArrowLeft, CreditCard, MapPin, Package } from "lucide-react";
import Link from "next/link";

import { OrderStatusBadge } from "@/components/crm/crm-badges";
import { OrderTimeline } from "@/components/crm/order-timeline";
import { PayNowButton } from "@/components/payments/pay-now-button";
import { CancelOrderButton } from "@/components/portal/cancel-order-button";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { rethrowNotFound } from "@/lib/api/page-errors";
import { requireRole } from "@/lib/auth/session";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { getOrderPaymentStatus } from "@/lib/services/payments/payment-status.service";
import { getOrderById } from "@/lib/services/orders/order.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Detail pesanan" };

const PAYMENT_LABELS = {
  unpaid: { tone: "amber", text: "Belum dibayar" },
  paid: { tone: "green", text: "Lunas" },
  cancelled: { tone: "slate", text: "Tidak perlu dibayar" },
} as const;

export default async function PortalOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRole(["customer"]);
  const { id } = await params;
  const { placed } = await searchParams;

  // Scope ke pelanggan yang login: pesanan orang lain menghasilkan 404.
  const scope = { customerId: user.id };
  const [order, payment] = await Promise.all([
    getOrderById(id, scope).catch(rethrowNotFound),
    getOrderPaymentStatus(id, scope).catch(rethrowNotFound),
  ]);
  const paymentLabel = PAYMENT_LABELS[payment.paymentState];

  return (
    <div className="space-y-6">
      <Link
        href="/portal/orders"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Semua pesanan saya
      </Link>

      {placed === "1" && order.status === "pending_payment" && (
        <Alert tone="success" title="Pesanan berhasil dibuat">
          Terima kasih! Stok untuk pesanan {order.number} sudah kami siapkan. Admin
          Toko Asri akan menghubungi Anda untuk konfirmasi pembayaran.
        </Alert>
      )}

      <PageHeader
        eyebrow={`Dipesan ${formatDateTime(order.placedAt)}`}
        title={order.number}
        action={<OrderStatusBadge status={order.status} />}
      />

      {order.status === "cancelled" && order.cancelReason && (
        <Alert tone="danger" title="Pesanan dibatalkan">
          {order.cancelReason}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-4 w-4 text-brand-600" /> Produk dipesan
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-slate-100">
                {order.items.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{item.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatNumber(item.quantity)} × {formatCurrency(item.unitPrice)}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-slate-900">
                      {formatCurrency(item.subtotal)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatCurrency(order.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Ongkir</span>
                  <span>{order.shippingCost === 0 ? "Gratis" : formatCurrency(order.shippingCost)}</span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Diskon</span>
                    <span>−{formatCurrency(order.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-bold text-slate-900">
                  <span>Total</span>
                  <span>{formatCurrency(order.totalAmount)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Lacak status</CardTitle>
            </CardHeader>
            <CardContent>
              <OrderTimeline history={order.history} showActor={false} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-brand-600" /> Pembayaran
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-700">
              <div className="flex items-center justify-between">
                <span>Status</span>
                <Badge tone={paymentLabel.tone}>{paymentLabel.text}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>Jumlah</span>
                <span className="font-semibold">{formatCurrency(payment.amount)}</span>
              </div>
              {payment.paidAt && (
                <p className="text-xs text-slate-500">Dibayar {formatDateTime(payment.paidAt)}</p>
              )}
              {payment.paymentState === "unpaid" && (
                payment.gatewayConfigured ? (
                  <PayNowButton
                    orderId={order.id}
                    methods={payment.availableMethods}
                    defaultMethod={payment.method ?? undefined}
                    existingPaymentUrl={payment.paymentUrl}
                  />
                ) : (
                  <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-500">
                    Pembayaran online belum diaktifkan. Admin akan mengonfirmasi pembayaran transfer/tunai Anda.
                  </p>
                )
              )}
              {order.status === "pending_payment" && <CancelOrderButton orderId={order.id} />}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand-600" /> Dikirim ke
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-slate-700">
              <p className="font-semibold">{order.shippingName}</p>
              <p className="text-xs text-slate-500">{order.shippingPhone}</p>
              <p className="text-xs text-slate-500">{order.shippingAddress}</p>
              {order.notes && (
                <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
                  Catatan: {order.notes}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
