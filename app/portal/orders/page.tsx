import { ArrowRight, Receipt, ShoppingCart } from "lucide-react";
import Link from "next/link";

import { OrderStatusBadge } from "@/components/crm/crm-badges";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { requireRole } from "@/lib/auth/session";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { cn, formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { listOrders } from "@/lib/services/orders/order.service";
import { ORDER_STATUSES, type OrderStatus } from "@/types/domain";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pesanan saya" };

export default async function PortalOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRole(["customer"]);
  const params = await searchParams;
  const status =
    typeof params.status === "string" &&
    (ORDER_STATUSES as readonly string[]).includes(params.status)
      ? (params.status as OrderStatus)
      : undefined;
  const rawPage = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const pageSize = 10;

  // customerId SELALU dari sesi: pelanggan hanya melihat pesanannya sendiri.
  const result = await listOrders({
    customerId: user.id,
    status,
    page,
    pageSize,
    skip: (page - 1) * pageSize,
  });

  const chip = (active: boolean) =>
    cn(
      "rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
      active
        ? "bg-brand-600 text-white"
        : "border border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700",
    );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Riwayat belanja"
        title="Pesanan saya"
        description="Pantau status pesanan Anda dari menunggu pembayaran sampai selesai."
        action={
          <Link href="/portal/catalog" className={buttonClasses()}>
            <ShoppingCart className="h-4 w-4" /> Belanja lagi
          </Link>
        }
      />

      <div className="flex flex-wrap gap-2">
        <Link href="/portal/orders" className={chip(!status)}>
          Semua
        </Link>
        {ORDER_STATUSES.map((value) => (
          <Link key={value} href={`/portal/orders?status=${value}`} className={chip(status === value)}>
            {ORDER_STATUS_LABELS[value]}
          </Link>
        ))}
      </div>

      {result.items.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={status ? "Tidak ada pesanan dengan status ini" : "Belum ada pesanan"}
          description="Pesanan yang Anda buat dari katalog akan tampil di sini."
          action={
            <Link href="/portal/catalog" className={buttonClasses({ size: "sm" })}>
              Mulai belanja
            </Link>
          }
          className="rounded-2xl border border-slate-200 bg-white"
        />
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-slate-100">
            {result.items.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/portal/orders/${order.id}`}
                  className="flex flex-col gap-3 p-5 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{order.number}</span>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDateTime(order.placedAt)} · {order.itemCount} produk ·{" "}
                      {formatNumber(order.totalQuantity)} unit
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-base font-bold text-slate-900">
                      {formatCurrency(order.totalAmount)}
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination meta={result.meta} basePath="/portal/orders" query={{ status }} />
        </div>
      )}
    </div>
  );
}
