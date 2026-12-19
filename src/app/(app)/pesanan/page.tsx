import Link from 'next/link'
import { CheckCircle2, Clock, ExternalLink, LayoutGrid, List, PackageCheck, ShoppingBag, Truck } from 'lucide-react'
import { waktuRelatif } from '@/lib/dashboard'
import { createClient } from '@/lib/supabase/server'
import { formatRupiah, formatTanggal } from '@/lib/format'
import {
  LABEL_METODE_AMBIL,
  LABEL_STATUS_PESANAN,
  NADA_STATUS_PESANAN,
  slotDariCatatan,
  type MetodeAmbil,
  type StatusPesanan,
} from '@/lib/pesanan'
import {
  Badge,
  Banner,
  Card,
  EmptyState,
  KpiCard,
  PageHeader,
  btnCls,
  btnDangerCls,
  btnGhostCls,
  pilCls,
} from '@/components/ui'
import { ubahStatusPesananAction } from './actions'

type OrderItemRow = {
  id: string
  nama_produk: string
  satuan: string
  qty: number
  harga_jual: number
  subtotal: number
}

type OrderRow = {
  id: string
  nomor: number
  nama_pembeli: string
  telepon: string | null
  metode_bayar: string
  metode_ambil: MetodeAmbil
  alamat_kirim: string | null
  catatan: string | null
  status: StatusPesanan
  total: number
  sale_id: string | null
  alasan_batal: string | null
  created_at: string
  customer_order_items: OrderItemRow[]
}

const FILTER_STATUS = [
  { kode: 'aktif', label: 'Antrean Aktif' },
  { kode: 'menunggu', label: 'Menunggu' },
  { kode: 'diproses', label: 'Disiapkan' },
  { kode: 'siap_diambil', label: 'Siap Diambil' },
  { kode: 'selesai', label: 'Selesai' },
  { kode: 'dibatalkan', label: 'Dibatalkan' },
  { kode: 'semua', label: 'Semua' },
] as const

// Tombol transisi status memakai Server Action yang sama untuk tampilan papan dan daftar.
function AksiStatus({ o }: { o: Pick<OrderRow, 'id' | 'status'> }) {
  const form = (status: StatusPesanan, isi: React.ReactNode, cls: string, alasan?: string) => (
    <form action={ubahStatusPesananAction}>
      <input type="hidden" name="order_id" value={o.id} />
      <input type="hidden" name="status" value={status} />
      {alasan && <input type="hidden" name="alasan" value={alasan} />}
      <button type="submit" className={cls}>{isi}</button>
    </form>
  )
  return (
    <div className="flex flex-wrap items-center gap-2">
      {o.status === 'menunggu' && form('diproses', 'Konfirmasi & siapkan', btnCls)}
      {o.status === 'diproses' && form('siap_diambil', 'Tandai siap', btnCls)}
      {(o.status === 'diproses' || o.status === 'siap_diambil') &&
        form('selesai', <><CheckCircle2 aria-hidden className="size-4" /> Selesaikan</>, 'inline-flex min-h-11 items-center gap-1.5 rounded-2xl bg-mint-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-mint-700/90')}
      {form('dibatalkan', 'Batalkan', btnDangerCls, 'Dibatalkan oleh pengelola toko')}
    </div>
  )
}

const KOLOM: { status: StatusPesanan; judul: string; ikon: React.ReactNode }[] = [
  { status: 'menunggu', judul: 'Menunggu', ikon: <Clock aria-hidden className="size-4" /> },
  { status: 'diproses', judul: 'Disiapkan', ikon: <ShoppingBag aria-hidden className="size-4" /> },
  { status: 'siap_diambil', judul: 'Siap diambil / diantar', ikon: <Truck aria-hidden className="size-4" /> },
  { status: 'selesai', judul: 'Selesai', ikon: <CheckCircle2 aria-hidden className="size-4" /> },
]

function PapanPesanan({ pesanan }: { pesanan: OrderRow[] }) {
  return (
    <div className="-mx-4 snap-x snap-mandatory overflow-x-auto scroll-px-4 px-4 pb-2 md:mx-0 md:snap-none md:px-0">
      <div className="flex gap-3 md:grid md:min-w-[60rem] md:grid-cols-4 md:gap-4">
        {KOLOM.map((k) => {
          const isi = pesanan.filter((o) => o.status === k.status).slice(0, k.status === 'selesai' ? 8 : 50)
          return (
            <section key={k.status} aria-labelledby={`kolom-${k.status}`} className="flex w-[82vw] max-w-sm shrink-0 snap-start flex-col rounded-[1.25rem] bg-slate-100/80 p-3 md:w-auto md:max-w-none">
              <h2 id={`kolom-${k.status}`} className="mb-3 flex items-center justify-between px-1 text-sm font-bold text-slate-800">
                <span className="flex items-center gap-2 text-slate-700">{k.ikon} {k.judul}</span>
                <span className="tabular rounded-full bg-white px-2 text-xs font-bold text-slate-700">{pesanan.filter((o) => o.status === k.status).length}</span>
              </h2>
              {isi.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-600">Kosong</p>
              ) : (
                <ul className="space-y-3">
                  {isi.map((o) => {
                    const { slot } = slotDariCatatan(o.catatan)
                    return (
                      <li key={o.id} className="space-y-2.5 rounded-2xl border border-slate-200/70 bg-white p-3.5 shadow-card">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-600">#{o.nomor} · {waktuRelatif(o.created_at)}</p>
                            <p className="truncate text-sm font-bold text-slate-900">{o.nama_pembeli}</p>
                          </div>
                          <span className="tabular shrink-0 text-sm font-extrabold text-slate-900">{formatRupiah(o.total)}</span>
                        </div>
                        <p className="line-clamp-2 text-xs text-slate-700">{o.customer_order_items.map((it) => `${it.qty}× ${it.nama_produk}`).join(', ')}</p>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge nada="info" titik={false}>{LABEL_METODE_AMBIL[o.metode_ambil]}</Badge>
                          {slot && <Badge nada="peringatan" titik={false}>{slot}</Badge>}
                          <Badge nada="info" titik={false}>{o.metode_bayar.toUpperCase()}</Badge>
                        </div>
                        {o.status !== 'selesai' && <AksiStatus o={o} />}
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

export default async function KelolaPesananPage({
  searchParams,
}: {
  searchParams: Promise<{ s?: string; v?: string; ok?: string; error?: string }>
}) {
  const { s, v, ok, error } = await searchParams
  const tampilan = v === 'daftar' ? 'daftar' : 'papan'
  const filter = FILTER_STATUS.some((x) => x.kode === s) ? (s as (typeof FILTER_STATUS)[number]['kode']) : 'aktif'

  const supabase = await createClient()
  const { data, error: qErr } = await supabase
    .from('customer_orders')
    .select(
      'id, nomor, nama_pembeli, telepon, metode_bayar, metode_ambil, alamat_kirim, catatan, status, total, sale_id, alasan_batal, created_at, customer_order_items(id, nama_produk, satuan, qty, harga_jual, subtotal)',
    )
    .order('created_at', { ascending: false })
    .limit(100)

  const semua: OrderRow[] = ((data as unknown as OrderRow[] | null) ?? []).map((o) => ({
    ...o,
    nomor: Number(o.nomor),
    total: Number(o.total),
    customer_order_items: (o.customer_order_items ?? []).map((it) => ({
      ...it,
      qty: Number(it.qty),
      harga_jual: Number(it.harga_jual),
      subtotal: Number(it.subtotal),
    })),
  }))

  const count = (st: StatusPesanan) => semua.filter((x) => x.status === st).length
  const tersaring = semua.filter((o) => {
    if (filter === 'semua') return true
    if (filter === 'aktif') return o.status === 'menunggu' || o.status === 'diproses' || o.status === 'siap_diambil'
    return o.status === filter
  })

  const galat =
    error ??
    (qErr
      ? qErr.message.includes('customer_orders')
        ? 'Tabel pesanan pembeli belum tersedia di Supabase. Jalankan migrasi supabase/migrations/20261216000100_pembeli_dan_pesanan.sql.'
        : qErr.message
      : undefined)

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pesanan Pembeli & Kontrol Operasional"
        subtitle="Kelola antrean pesanan online Toko Asri. Menyelesaikan pesanan otomatis memotong stok FEFO dan mencatat transaksi ke ERP & CRM."
      >
        <Link href="/toko" className={btnGhostCls}>
          Pratinjau Katalog <ExternalLink className="size-3.5" />
        </Link>
      </PageHeader>

      <Banner ok={ok} error={galat} />

      {/* Indikator per status: hanya di tampilan daftar, karena kolom papan sudah menampilkan jumlahnya */}
      <div className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-4 ${tampilan === 'papan' ? 'hidden' : ''}`}>
        <KpiCard
          judul="Menunggu Konfirmasi"
          nilai={String(count('menunggu'))}
          ikon={<Clock className="size-5" />}
          nada={count('menunggu') > 0 ? 'peringatan' : 'sukses'}
          keterangan="Perlu segera dikonfirmasi"
        />
        <KpiCard
          judul="Sedang Disiapkan"
          nilai={String(count('diproses'))}
          ikon={<ShoppingBag className="size-5" />}
          nada="info"
          keterangan="Pengemasan dari freezer"
        />
        <KpiCard
          judul="Siap Diambil / Diantar"
          nilai={String(count('siap_diambil'))}
          ikon={<Truck className="size-5" />}
          nada="info"
          keterangan="Menunggu serah terima"
        />
        <KpiCard
          judul="Selesai (Masuk ERP)"
          nilai={String(count('selesai'))}
          ikon={<CheckCircle2 className="size-5" />}
          nada="sukses"
          keterangan="Stok FEFO & jurnal tersinkron"
        />
      </div>

      <nav aria-label="Tampilan pesanan" className="inline-flex rounded-xl border border-slate-200/80 bg-white p-1 shadow-card">
        {([['papan', 'Papan', LayoutGrid], ['daftar', 'Daftar', List]] as const).map(([kode, label, Ikon]) => (
          <Link key={kode} href={kode === 'papan' ? '/pesanan' : '/pesanan?v=daftar'} aria-current={tampilan === kode ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition ${tampilan === kode ? 'bg-navy-800 text-white' : 'text-slate-700 hover:bg-slate-100'}`}>
            <Ikon aria-hidden className="size-4" /> {label}
          </Link>
        ))}
      </nav>

      {tampilan === 'papan' ? (
        <PapanPesanan pesanan={semua} />
      ) : (<>
      {/* Filter Status */}
      <div className="flex flex-wrap gap-2">
        {FILTER_STATUS.map((f) => (
          <Link key={f.kode} href={`/pesanan?v=daftar&s=${f.kode}`} className={pilCls(filter === f.kode)}>
            {f.label}
          </Link>
        ))}
      </div>

      {tersaring.length === 0 ? (
        <Card>
          <EmptyState
            judul="Tidak ada pesanan pada filter ini"
            teks="Pesanan baru dari halaman katalog pembeli (/toko) akan otomatis muncul di sini."
            ikon={<PackageCheck className="size-6" />}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {tersaring.map((o) => (
            <Card key={o.id} className="space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">#{o.nomor}</span>
                    <span className="font-semibold text-slate-900">{o.nama_pembeli}</span>
                    <Badge nada={NADA_STATUS_PESANAN[o.status]}>{LABEL_STATUS_PESANAN[o.status]}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatTanggal(o.created_at)} · {LABEL_METODE_AMBIL[o.metode_ambil]} · Bayar{' '}
                    {o.metode_bayar.toUpperCase()}
                    {o.telepon ? ` · WA ${o.telepon}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <div className="tabular text-lg font-extrabold text-slate-900">{formatRupiah(o.total)}</div>
                  {o.sale_id && (
                    <Link href={`/kasir/riwayat/${o.sale_id}`} className="text-xs font-semibold text-brand-700 hover:underline">
                      Lihat Struk ERP
                    </Link>
                  )}
                </div>
              </div>

              <ul className="divide-y divide-slate-100 text-sm">
                {o.customer_order_items.map((it) => (
                  <li key={it.id} className="flex items-center justify-between gap-2 py-1.5">
                    <span>
                      <strong className="font-medium text-slate-800">{it.nama_produk}</strong>
                      <span className="ml-2 text-xs text-slate-500">
                        {it.qty} {it.satuan} × {formatRupiah(it.harga_jual)}
                      </span>
                    </span>
                    <span className="tabular font-semibold text-slate-900">{formatRupiah(it.subtotal)}</span>
                  </li>
                ))}
              </ul>

              {(o.alamat_kirim || o.catatan || o.alasan_batal) && (
                <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 space-y-0.5">
                  {o.alamat_kirim && <p>Alamat antar: <strong className="text-slate-800">{o.alamat_kirim}</strong></p>}
                  {o.catatan && <p>Catatan pembeli: {o.catatan}</p>}
                  {o.alasan_batal && <p className="text-red-700">Alasan batal: {o.alasan_batal}</p>}
                </div>
              )}

              {o.status !== 'selesai' && o.status !== 'dibatalkan' && (
                <div className="border-t border-slate-100 pt-3"><AksiStatus o={o} /></div>
              )}
            </Card>
          ))}
        </div>
      )}
      </>)}
    </div>
  )
}
