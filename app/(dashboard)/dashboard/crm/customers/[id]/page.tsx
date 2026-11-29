import {
  ArrowLeft,
  CalendarClock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Receipt,
  ShoppingBag,
  Star,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import {
  CustomerTypeBadge,
  InteractionStatusBadge,
  InteractionTypeBadge,
  OrderStatusBadge,
  SegmentBadge,
} from "@/components/crm/crm-badges";
import { CustomerProfileForm } from "@/components/crm/customer-profile-form";
import { InteractionForm } from "@/components/crm/interaction-form";
import { InteractionStatusActions } from "@/components/crm/interaction-status-actions";
import { ActiveStatusBadge } from "@/components/scm/scm-badges";
import { Badge } from "@/components/ui/badge";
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
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
} from "@/lib/format";
import { rethrowNotFound } from "@/lib/api/page-errors";
import { getCustomerById } from "@/lib/services/crm/customer.service";
import { listInteractions } from "@/lib/services/crm/interaction.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Detail pelanggan" };

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const customer = await getCustomerById(id).catch(rethrowNotFound);
  const interactions = await listInteractions({
    customerId: id,
    page: 1,
    pageSize: 20,
    skip: 0,
  });
  const { stats } = customer;
  const now = Date.now();

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/crm/customers"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke daftar pelanggan
      </Link>

      <PageHeader
        eyebrow="Profil pelanggan"
        title={customer.name}
        description={`Terdaftar sejak ${formatDate(customer.createdAt)}.`}
        action={
          <div className="flex flex-wrap gap-1.5">
            <CustomerTypeBadge type={customer.customerType} />
            <SegmentBadge segment={customer.segment} />
            <ActiveStatusBadge isActive={customer.isActive} />
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total belanja"
          value={formatCurrency(stats.totalSpent)}
          hint="Dari pesanan yang sudah dibayar"
          icon={Wallet}
          tone="green"
        />
        <StatCard
          label="Pesanan sah"
          value={formatNumber(stats.totalOrders)}
          hint={`${formatNumber(stats.completedOrders)} selesai`}
          icon={ShoppingBag}
        />
        <StatCard
          label="Transaksi ERP"
          value={formatNumber(stats.transactionCount)}
          hint="Jurnal pemasukan terhubung"
          icon={Receipt}
          tone="violet"
        />
        <StatCard
          label="Terakhir belanja"
          value={stats.lastOrderAt ? formatDate(stats.lastOrderAt) : "—"}
          hint={stats.firstOrderAt ? `Pertama ${formatDate(stats.firstOrderAt)}` : "Belum pernah belanja"}
          icon={CalendarClock}
          tone="slate"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Kontak</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm text-slate-700">
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-slate-400" /> {customer.email}
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-slate-400" /> {customer.phone ?? "Belum diisi"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Profil & preferensi</CardTitle>
              <CardDescription>Tipe pelanggan dan kebutuhan khusus.</CardDescription>
            </CardHeader>
            <CardContent>
              <CustomerProfileForm customer={customer} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Alamat pengiriman</CardTitle>
              <CardDescription>
                {customer.addresses.length} alamat · dikelola pelanggan dari portal.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {customer.addresses.length === 0 ? (
                <p className="text-sm text-slate-400">Pelanggan belum menambahkan alamat.</p>
              ) : (
                customer.addresses.map((address) => (
                  <div
                    key={address.id}
                    className="rounded-xl border border-slate-200 p-3 text-xs text-slate-600"
                  >
                    <div className="mb-1 flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-brand-500" />
                      <span className="text-sm font-semibold text-slate-800">{address.label}</span>
                      {address.isPrimary && (
                        <Badge tone="brand" className="text-[10px]">
                          <Star className="h-3 w-3" /> Utama
                        </Badge>
                      )}
                    </div>
                    <p>
                      {address.recipientName} · {address.phone}
                    </p>
                    <p>
                      {[address.addressLine, address.district, address.city, address.postalCode]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {address.notes && <p className="mt-1 italic text-slate-400">{address.notes}</p>}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:p-6">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Riwayat pesanan</h3>
                <p className="mt-1 text-sm text-slate-500">Pesanan terbaru pelanggan ini.</p>
              </div>
              <Link
                href={`/dashboard/crm/orders?customerId=${customer.id}`}
                className={buttonClasses({ variant: "outline", size: "sm" })}
              >
                Semua pesanan
              </Link>
            </div>
            {customer.recentOrders.length === 0 ? (
              <EmptyState
                icon={ShoppingBag}
                title="Belum ada pesanan"
                description="Pesanan dari portal pelanggan akan muncul di sini."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>No. pesanan</th>
                      <th>Tanggal</th>
                      <th className="text-right">Item</th>
                      <th className="text-right">Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customer.recentOrders.map((order) => (
                      <tr key={order.id}>
                        <td>
                          <Link
                            href={`/dashboard/crm/orders/${order.id}`}
                            className="text-sm font-semibold text-brand-700 hover:underline"
                          >
                            {order.number}
                          </Link>
                        </td>
                        <td className="text-xs text-slate-500">{formatDateTime(order.placedAt)}</td>
                        <td className="text-right text-sm text-slate-700">{order.itemCount}</td>
                        <td className="text-right text-sm font-semibold text-slate-900">
                          {formatCurrency(order.totalAmount)}
                        </td>
                        <td>
                          <OrderStatusBadge status={order.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-brand-600" /> Layanan pelanggan
              </CardTitle>
              <CardDescription>
                Catatan keluhan, pertanyaan, dan jadwal follow-up oleh staff.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-4">
                <InteractionForm
                  customerId={customer.id}
                  orders={customer.recentOrders.map((order) => ({
                    id: order.id,
                    number: order.number,
                  }))}
                />
              </div>

              {interactions.items.length === 0 ? (
                <p className="text-center text-sm text-slate-400">Belum ada catatan interaksi.</p>
              ) : (
                <ol className="space-y-3">
                  {interactions.items.map((item) => {
                    const overdue =
                      item.status !== "resolved" &&
                      item.followUpAt !== null &&
                      new Date(item.followUpAt).getTime() <= now;
                    return (
                      <li key={item.id} className="rounded-xl border border-slate-200 p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <InteractionTypeBadge type={item.type} />
                          <InteractionStatusBadge status={item.status} />
                          {item.order && (
                            <Link
                              href={`/dashboard/crm/orders/${item.order.id}`}
                              className="text-[11px] font-semibold text-brand-700 hover:underline"
                            >
                              {item.order.number}
                            </Link>
                          )}
                          <span className="ml-auto text-[11px] text-slate-400">
                            {formatDateTime(item.createdAt)} · {item.staff.name}
                          </span>
                        </div>
                        <p className="mt-2 text-sm font-semibold text-slate-800">{item.subject}</p>
                        {item.notes && (
                          <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{item.notes}</p>
                        )}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <p className={overdue ? "text-xs font-semibold text-amber-600" : "text-xs text-slate-400"}>
                            {item.status === "resolved" && item.resolvedAt
                              ? `Selesai ${formatDateTime(item.resolvedAt)}`
                              : item.followUpAt
                                ? `${overdue ? "Follow-up jatuh tempo" : "Follow-up"} ${formatDate(item.followUpAt)}`
                                : "Tanpa jadwal follow-up"}
                          </p>
                          <InteractionStatusActions interactionId={item.id} status={item.status} />
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
