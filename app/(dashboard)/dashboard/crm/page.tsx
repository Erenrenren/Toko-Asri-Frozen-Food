import {
  ArrowRight,
  BellRing,
  Crown,
  MessageSquareWarning,
  Repeat,
  ShoppingBag,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import {
  CustomerTypeBadge,
  OrderStatusBadge,
  ORDER_STATUS_TONES,
  SegmentBadge,
} from "@/components/crm/crm-badges";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { CUSTOMER_SEGMENT_LABELS } from "@/lib/constants";
import { cn, formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { getCrmOverview } from "@/lib/services/crm/overview.service";
import { CUSTOMER_SEGMENTS, ORDER_STATUSES } from "@/types/domain";

export const dynamic = "force-dynamic";
export const metadata = { title: "CRM" };

const barColors: Record<string, string> = {
  amber: "bg-amber-400",
  sky: "bg-sky-400",
  violet: "bg-violet-400",
  green: "bg-emerald-500",
  rose: "bg-rose-400",
};

const segmentBarColors: Record<string, string> = {
  baru: "bg-sky-400",
  aktif: "bg-emerald-500",
  repeat_buyer: "bg-brand-500",
  dormant: "bg-slate-300",
  vip: "bg-violet-500",
};

export default async function CrmOverviewPage() {
  const overview = await getCrmOverview();
  const { customers, orders, interactions, topCustomers } = overview;
  const maxStatusCount = Math.max(1, ...Object.values(orders.byStatus));
  const needsAttention = orders.byStatus.paid + orders.byStatus.processing;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Modul CRM · Tahap 3"
        title="Pelanggan & Pesanan"
        description="Pantau pertumbuhan pelanggan, repeat buyer, status pemenuhan pesanan, dan tindak lanjut layanan pelanggan Toko Asri."
        action={
          <>
            <Link href="/dashboard/crm/orders" className={buttonClasses()}>
              <ShoppingBag className="h-4 w-4" /> Kelola pesanan
            </Link>
            <Link
              href="/dashboard/crm/customers"
              className={buttonClasses({ variant: "outline" })}
            >
              <Users className="h-4 w-4" /> Data pelanggan
            </Link>
          </>
        }
      />

      <Alert tone="info" title="Terhubung dengan ERP & SCM">
        Checkout mengurangi <strong>stok</strong> lewat mutasi SCM (FIFO batch),
        pesanan yang dibayar dicatat sebagai <strong>pemasukan penjualan</strong>{" "}
        di jurnal ERP, dan pembatalan mengembalikan stok secara otomatis.
      </Alert>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pelanggan aktif"
          value={formatNumber(customers.total)}
          hint={`${formatNumber(customers.newLast30Days)} akun baru 30 hari terakhir`}
          icon={UserPlus}
        />
        <StatCard
          label="Repeat buyer"
          value={`${customers.repeatRate}%`}
          hint={`${formatNumber(customers.repeatBuyers)} dari ${formatNumber(customers.buyers)} pembeli`}
          icon={Repeat}
          tone="violet"
        />
        <StatCard
          label="Omzet bulan ini"
          value={formatCurrency(orders.revenueThisMonth)}
          hint={`Rata-rata ${formatCurrency(orders.averageOrderValue)} / pesanan`}
          icon={Wallet}
          tone="green"
        />
        <StatCard
          label="Perlu ditindaklanjuti"
          value={formatNumber(interactions.open + interactions.inProgress)}
          hint={`${formatNumber(interactions.followUpDue)} follow-up jatuh tempo`}
          icon={MessageSquareWarning}
          tone={interactions.followUpDue > 0 ? "amber" : "slate"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Pesanan per status</CardTitle>
            <CardDescription>
              {formatNumber(orders.total)} pesanan tercatat ·{" "}
              {formatNumber(needsAttention)} menunggu diproses/dikirim.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {ORDER_STATUSES.map((status) => {
              const count = orders.byStatus[status];
              return (
                <Link
                  key={status}
                  href={`/dashboard/crm/orders?status=${status}`}
                  className="group grid grid-cols-[150px_1fr_48px] items-center gap-3 rounded-xl px-2 py-1.5 transition hover:bg-slate-50"
                >
                  <OrderStatusBadge status={status} />
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        barColors[ORDER_STATUS_TONES[status]],
                      )}
                      style={{ width: `${(count / maxStatusCount) * 100}%` }}
                    />
                  </div>
                  <span className="text-right text-sm font-semibold text-slate-700">
                    {formatNumber(count)}
                  </span>
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Segmen pelanggan</CardTitle>
            <CardDescription>
              Dihitung otomatis dari frekuensi & nilai belanja.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {CUSTOMER_SEGMENTS.map((segment) => {
              const count = customers.segments[segment];
              const percent =
                customers.total === 0 ? 0 : Math.round((count / customers.total) * 100);
              return (
                <Link
                  key={segment}
                  href={`/dashboard/crm/customers?segment=${segment}`}
                  className="block rounded-xl px-2 py-1.5 transition hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      {CUSTOMER_SEGMENT_LABELS[segment]}
                    </span>
                    <span className="text-slate-500">
                      {formatNumber(count)} · {percent}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn("h-full rounded-full", segmentBarColors[segment])}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Card>
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:p-6">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Crown className="h-4 w-4 text-violet-500" /> Pelanggan teratas
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Berdasarkan total belanja dari pesanan sah (dibayar, diproses, selesai).
            </p>
          </div>
          <Link
            href="/dashboard/crm/customers"
            className={buttonClasses({ variant: "outline", size: "sm" })}
          >
            Semua pelanggan <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {topCustomers.length === 0 ? (
          <EmptyState
            icon={Crown}
            title="Belum ada pesanan sah"
            description="Pelanggan teratas akan muncul setelah ada pesanan yang dibayar."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Pelanggan</th>
                  <th>Tipe & segmen</th>
                  <th className="text-right">Pesanan</th>
                  <th className="text-right">Total belanja</th>
                  <th>Terakhir belanja</th>
                </tr>
              </thead>
              <tbody>
                {topCustomers.map((customer, index) => (
                  <tr key={customer.id}>
                    <td className="text-sm font-bold text-slate-400">{index + 1}</td>
                    <td>
                      <Link
                        href={`/dashboard/crm/customers/${customer.id}`}
                        className="text-sm font-semibold text-slate-800 hover:text-brand-700"
                      >
                        {customer.name}
                      </Link>
                      <p className="text-[11px] text-slate-400">{customer.email}</p>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        <CustomerTypeBadge type={customer.customerType} />
                        <SegmentBadge segment={customer.segment} />
                      </div>
                    </td>
                    <td className="text-right text-sm text-slate-700">
                      {formatNumber(customer.totalOrders)}
                    </td>
                    <td className="text-right text-sm font-semibold text-slate-900">
                      {formatCurrency(customer.totalSpent)}
                    </td>
                    <td className="text-xs text-slate-500">
                      {customer.lastOrderAt ? formatDate(customer.lastOrderAt) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {interactions.followUpDue > 0 && (
        <Alert tone="warning" title="Follow-up jatuh tempo">
          <span className="inline-flex items-center gap-1.5">
            <BellRing className="h-3.5 w-3.5" />
            Ada {formatNumber(interactions.followUpDue)} catatan pelanggan yang
            jadwal tindak lanjutnya sudah tiba. Buka detail pelanggan untuk
            menindaklanjuti.
          </span>
        </Alert>
      )}
    </div>
  );
}
