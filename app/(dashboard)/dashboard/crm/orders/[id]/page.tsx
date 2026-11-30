import { ArrowLeft, CreditCard, MapPin, Package, User } from "lucide-react";
import Link from "next/link";

import { OrderStatusBadge } from "@/components/crm/crm-badges";
import { OrderStatusActions } from "@/components/crm/order-status-actions";
import { OrderTimeline } from "@/components/crm/order-timeline";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { rethrowNotFound } from "@/lib/api/page-errors";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { getOrderById } from "@/lib/services/orders/order.service";
import { isPaymentHookConfigured } from "@/lib/services/payments/payment.hook";

export const dynamic = "force-dynamic";
export const metadata = { title: "Detail pesanan" };

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await getOrderById(id).catch(rethrowNotFound);
  const grossProfit = order.items.reduce(
    (sum, item) => sum + (item.unitPrice - item.unitCost) * item.quantity,
    0,
  );

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/crm/orders"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke daftar pesanan
      </Link>

      <PageHeader
        eyebrow={`Pesanan · ${formatDateTime(order.placedAt)}`}
        title={order.number}
        description={order.createdBy ? `Dibuat staff ${order.createdBy.name}.` : "Dibuat pelanggan dari portal."}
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
                <Package className="h-4 w-4 text-brand-600" /> Item pesanan
              </CardTitle>
              <CardDescription>
                Harga & HPP dikunci saat checkout. Stok dikurangi lewat mutasi SCM.
              </CardDescription>
            </CardHeader>
            <div className="mt-4 overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Harga</th>
                    <th className="text-right">HPP</th>
                    <th className="text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <p className="text-sm font-semibold text-slate-800">{item.name}</p>
                        <p className="text-[11px] text-slate-400">{item.sku}</p>
                      </td>
                      <td className="text-right text-sm text-slate-700">{formatNumber(item.quantity)}</td>
                      <td className="text-right text-sm text-slate-700">{formatCurrency(item.unitPrice)}</td>
                      <td className="text-right text-xs text-slate-400">{formatCurrency(item.unitCost)}</td>
                      <td className="text-right text-sm font-semibold text-slate-900">
                        {formatCurrency(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <CardContent className="space-y-1.5 border-t border-slate-100 text-sm">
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
              <p className="text-right text-[11px] text-slate-400">
                Estimasi laba kotor produk: {formatCurrency(grossProfit)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Riwayat status</CardTitle>
            </CardHeader>
            <CardContent>
              <OrderTimeline history={order.history} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Ubah status</CardTitle>
              <CardDescription>
                Menunggu bayar → dibayar → diproses → selesai.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <OrderStatusActions orderId={order.id} orderNumber={order.number} status={order.status} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-4 w-4 text-brand-600" /> Pelanggan
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-slate-700">
              <Link
                href={`/dashboard/crm/customers/${order.customer.id}`}
                className="font-semibold text-brand-700 hover:underline"
              >
                {order.customer.name}
              </Link>
              <p className="text-xs text-slate-500">{order.customer.email}</p>
              {order.customer.phone && <p className="text-xs text-slate-500">{order.customer.phone}</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand-600" /> Pengiriman
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-slate-700">
              <p className="font-semibold">{order.shippingName ?? "—"}</p>
              <p className="text-xs text-slate-500">{order.shippingPhone}</p>
              <p className="text-xs text-slate-500">{order.shippingAddress}</p>
              {order.notes && (
                <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
                  Catatan: {order.notes}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-brand-600" /> Pembayaran
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-700">
              <p>
                {order.paidAt ? `Dibayar ${formatDateTime(order.paidAt)}` : "Belum dibayar"}
              </p>
              <Badge tone={isPaymentHookConfigured() ? "green" : "slate"}>
                {isPaymentHookConfigured() ? "Payment gateway aktif" : "Gateway: Tahap 4"}
              </Badge>
              <p className="text-[11px] text-slate-400">
                Sampai Tahap 4, pembayaran dikonfirmasi manual oleh staff.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
