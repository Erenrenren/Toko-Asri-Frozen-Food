import { Search, ShoppingBag } from "lucide-react";
import Link from "next/link";

import { OrderStatusBadge } from "@/components/crm/crm-badges";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { cn, formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { listOrders } from "@/lib/services/orders/order.service";
import { ORDER_STATUSES, type OrderStatus } from "@/types/domain";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pesanan" };

function readDateParam(value: unknown, endOfDay = false): Date | undefined {
  if (typeof value !== "string" || !value) return undefined;
  const date = new Date(`${value}T${endOfDay ? "23:59:59" : "00:00:00"}`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const search =
    typeof params.search === "string" && params.search.trim() ? params.search.trim() : undefined;
  const status =
    typeof params.status === "string" &&
    (ORDER_STATUSES as readonly string[]).includes(params.status)
      ? (params.status as OrderStatus)
      : undefined;
  const customerId =
    typeof params.customerId === "string" && params.customerId ? params.customerId : undefined;
  const from = typeof params.from === "string" ? params.from : undefined;
  const to = typeof params.to === "string" ? params.to : undefined;
  const rawPage = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const pageSize = 10;

  const result = await listOrders({
    search,
    status,
    customerId,
    from: readDateParam(from),
    to: readDateParam(to, true),
    page,
    pageSize,
    skip: (page - 1) * pageSize,
  });

  const tabQuery = (value?: OrderStatus) => {
    const query = new URLSearchParams();
    if (value) query.set("status", value);
    if (search) query.set("search", search);
    if (customerId) query.set("customerId", customerId);
    const text = query.toString();
    return text ? `/dashboard/crm/orders?${text}` : "/dashboard/crm/orders";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pemenuhan pesanan"
        title="Pesanan pelanggan"
        description="Pantau pesanan dari portal, konfirmasi pembayaran manual, proses pengiriman, dan tangani pembatalan."
      />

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
        {ORDER_STATUSES.map((value) => (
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
            {ORDER_STATUS_LABELS[value]}
          </Link>
        ))}
      </div>

      <Card>
        <div className="border-b border-slate-100 p-5 sm:p-6">
          <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_160px_160px_auto]" method="get">
            {status && <input type="hidden" name="status" value={status} />}
            {customerId && <input type="hidden" name="customerId" value={customerId} />}
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                name="search"
                defaultValue={search ?? ""}
                placeholder="Cari no. pesanan, nama, atau email pelanggan..."
                className="input-base pl-9"
              />
            </div>
            <input type="date" name="from" defaultValue={from ?? ""} className="input-base" aria-label="Dari tanggal" />
            <input type="date" name="to" defaultValue={to ?? ""} className="input-base" aria-label="Sampai tanggal" />
            <button type="submit" className={buttonClasses()}>
              Terapkan
            </button>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            <Badge tone="slate">{formatNumber(result.meta.total)} pesanan</Badge>
            {customerId && (
              <>
                <span>·</span>
                <span>Difilter untuk satu pelanggan.</span>
                <Link href="/dashboard/crm/orders" className="font-semibold text-brand-700 hover:underline">
                  Hapus filter
                </Link>
              </>
            )}
          </div>
        </div>

        {result.items.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="Belum ada pesanan"
            description="Pesanan yang dibuat pelanggan dari portal akan muncul di sini."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>No. pesanan</th>
                  <th>Pelanggan</th>
                  <th>Tanggal</th>
                  <th className="text-right">Item</th>
                  <th className="text-right">Total</th>
                  <th>Status</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link
                        href={`/dashboard/crm/orders/${order.id}`}
                        className="text-sm font-semibold text-brand-700 hover:underline"
                      >
                        {order.number}
                      </Link>
                    </td>
                    <td>
                      <Link
                        href={`/dashboard/crm/customers/${order.customer.id}`}
                        className="text-sm text-slate-700 hover:text-brand-700"
                      >
                        {order.customer.name}
                      </Link>
                    </td>
                    <td className="text-xs text-slate-500">{formatDateTime(order.placedAt)}</td>
                    <td className="text-right">
                      <p className="text-sm text-slate-700">{order.itemCount} produk</p>
                      <p className="text-[11px] text-slate-400">{formatNumber(order.totalQuantity)} unit</p>
                    </td>
                    <td className="text-right text-sm font-semibold text-slate-900">
                      {formatCurrency(order.totalAmount)}
                    </td>
                    <td>
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="text-right">
                      <Link
                        href={`/dashboard/crm/orders/${order.id}`}
                        className={buttonClasses({ variant: "outline", size: "sm" })}
                      >
                        Detail
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          meta={result.meta}
          basePath="/dashboard/crm/orders"
          query={{ search, status, customerId, from, to }}
        />
      </Card>
    </div>
  );
}
