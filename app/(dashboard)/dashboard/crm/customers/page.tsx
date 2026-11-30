import { Search, Users } from "lucide-react";
import Link from "next/link";

import { CustomerTypeBadge, SegmentBadge } from "@/components/crm/crm-badges";
import { ActiveStatusBadge } from "@/components/scm/scm-badges";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { CUSTOMER_SEGMENT_LABELS, CUSTOMER_TYPE_LABELS } from "@/lib/constants";
import { formatCurrency, formatDate, formatNumber, getInitials } from "@/lib/format";
import { listCustomers } from "@/lib/services/crm/customer.service";
import {
  CUSTOMER_SEGMENTS,
  CUSTOMER_TYPES,
  type CustomerSegment,
  type CustomerType,
} from "@/types/domain";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pelanggan" };

function pick<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined;
}

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const search = typeof params.search === "string" && params.search.trim() ? params.search.trim() : undefined;
  const type = pick<CustomerType>(params.type, CUSTOMER_TYPES);
  const segment = pick<CustomerSegment>(params.segment, CUSTOMER_SEGMENTS);
  const status = pick(params.status, ["active", "inactive"] as const);
  const rawPage = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const pageSize = 10;

  const result = await listCustomers({
    search,
    type,
    segment,
    isActive: status === undefined ? undefined : status === "active",
    page,
    pageSize,
    skip: (page - 1) * pageSize,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Database pelanggan"
        title="Pelanggan"
        description="Profil, alamat pengiriman, catatan kebutuhan khusus, serta riwayat belanja setiap pelanggan Toko Asri."
      />

      <Card>
        <div className="border-b border-slate-100 p-5 sm:p-6">
          <form
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_170px_170px_150px_auto]"
            method="get"
          >
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                name="search"
                defaultValue={search ?? ""}
                placeholder="Cari nama, email, atau telepon..."
                className="input-base pl-9"
              />
            </div>
            <select name="type" defaultValue={type ?? ""} className="input-base" aria-label="Filter tipe pelanggan">
              <option value="">Semua tipe</option>
              {CUSTOMER_TYPES.map((value) => (
                <option key={value} value={value}>
                  {CUSTOMER_TYPE_LABELS[value]}
                </option>
              ))}
            </select>
            <select name="segment" defaultValue={segment ?? ""} className="input-base" aria-label="Filter segmen">
              <option value="">Semua segmen</option>
              {CUSTOMER_SEGMENTS.map((value) => (
                <option key={value} value={value}>
                  {CUSTOMER_SEGMENT_LABELS[value]}
                </option>
              ))}
            </select>
            <select name="status" defaultValue={status ?? ""} className="input-base" aria-label="Filter status akun">
              <option value="">Semua akun</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
            <button type="submit" className={buttonClasses()}>
              Terapkan
            </button>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            <Badge tone="slate">{formatNumber(result.meta.total)} pelanggan</Badge>
            <span>·</span>
            <span>Total belanja hanya menghitung pesanan yang sudah dibayar.</span>
          </div>
        </div>

        {result.items.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Pelanggan tidak ditemukan"
            description="Ubah filter pencarian. Pelanggan baru terdaftar otomatis saat membuat akun di halaman registrasi."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Pelanggan</th>
                  <th>Tipe & segmen</th>
                  <th>Alamat utama</th>
                  <th className="text-right">Transaksi</th>
                  <th className="text-right">Total belanja</th>
                  <th>Terakhir belanja</th>
                  <th>Akun</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <Link
                        href={`/dashboard/crm/customers/${customer.id}`}
                        className="group flex items-center gap-3"
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-[11px] font-bold text-white">
                          {getInitials(customer.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="max-w-[200px] truncate text-sm font-semibold text-slate-800 group-hover:text-brand-700">
                            {customer.name}
                          </p>
                          <p className="max-w-[200px] truncate text-[11px] text-slate-400">
                            {customer.phone ?? customer.email}
                          </p>
                        </div>
                      </Link>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        <CustomerTypeBadge type={customer.customerType} />
                        <SegmentBadge segment={customer.segment} />
                      </div>
                    </td>
                    <td>
                      {customer.primaryAddress ? (
                        <>
                          <p className="text-xs font-medium text-slate-700">
                            {customer.primaryAddress.city}
                          </p>
                          <p className="max-w-[200px] truncate text-[11px] text-slate-400">
                            {customer.primaryAddress.addressLine}
                          </p>
                        </>
                      ) : (
                        <span className="text-[11px] text-slate-400">Belum ada alamat</span>
                      )}
                    </td>
                    <td className="text-right">
                      <p className="text-sm font-semibold text-slate-800">
                        {formatNumber(customer.stats.totalOrders)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatNumber(customer.stats.completedOrders)} selesai
                      </p>
                    </td>
                    <td className="text-right text-sm font-semibold text-slate-900">
                      {formatCurrency(customer.stats.totalSpent)}
                    </td>
                    <td className="text-xs text-slate-500">
                      {customer.stats.lastOrderAt ? formatDate(customer.stats.lastOrderAt) : "—"}
                    </td>
                    <td>
                      <ActiveStatusBadge isActive={customer.isActive} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          meta={result.meta}
          basePath="/dashboard/crm/customers"
          query={{ search, type, segment, status }}
        />
      </Card>
    </div>
  );
}
