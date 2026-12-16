import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft, CheckCircle2, Clock, PackageCheck, ShoppingBag, XCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getSessionProfile } from '@/lib/auth'
import { formatRupiah, formatTanggal } from '@/lib/format'
import {
  LABEL_METODE_AMBIL,
  LABEL_STATUS_PESANAN,
  NADA_STATUS_PESANAN,
  type MetodeAmbil,
  type StatusPesanan,
} from '@/lib/pesanan'
import { Badge, Banner, Card, EmptyState, PageHeader, btnCls, btnDangerCls, btnGhostCls } from '@/components/ui'
import { batalPesananPembeliAction } from '../actions'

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
  metode_bayar: string
  metode_ambil: MetodeAmbil
  alamat_kirim: string | null
  catatan: string | null
  status: StatusPesanan
  total: number
  alasan_batal: string | null
  created_at: string
  customer_order_items: OrderItemRow[]
}

const TAHAP: { status: StatusPesanan; label: string }[] = [
  { status: 'menunggu', label: 'Menunggu' },
  { status: 'diproses', label: 'Disiapkan' },
  { status: 'siap_diambil', label: 'Siap' },
  { status: 'selesai', label: 'Selesai' },
]

function indeksTahap(status: StatusPesanan): number {
  const idx = TAHAP.findIndex((t) => t.status === status)
  return idx
}

export default async function PesananPembeliPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  const { ok, error } = await searchParams
  const profil = await getSessionProfile()
  if (!profil) redirect('/login')
  if (profil.peran !== 'pembeli') redirect('/pesanan')

  const supabase = await createClient()
  const { data, error: qErr } = await supabase
    .from('customer_orders')
    .select(
      'id, nomor, metode_bayar, metode_ambil, alamat_kirim, catatan, status, total, alasan_batal, created_at, customer_order_items(id, nama_produk, satuan, qty, harga_jual, subtotal)',
    )
    .eq('user_id', profil.userId)
    .order('created_at', { ascending: false })
    .limit(50)

  const pesanan: OrderRow[] = ((data as unknown as OrderRow[] | null) ?? []).map((o) => ({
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

  return (
    <div className="space-y-5">
      <PageHeader title="Status & Riwayat Pesanan Saya" subtitle={`Pesanan atas nama ${profil.nama} di Toko Asri Frozen Food.`}>
        <Link href="/toko" className={btnGhostCls}>
          <ArrowLeft className="size-3.5" /> Kembali ke Katalog
        </Link>
      </PageHeader>

      <Banner ok={ok} error={error ?? qErr?.message} />

      {pesanan.length === 0 ? (
        <Card>
          <EmptyState
            judul="Belum ada pesanan"
            teks="Mulai belanja frozen food di katalog toko kami untuk melihat status dan riwayat pesanan di sini."
            ikon={<ShoppingBag className="size-6" />}
          >
            <Link href="/toko" className={`${btnCls} mt-2`}>
              Belanja Sekarang
            </Link>
          </EmptyState>
        </Card>
      ) : (
        <div className="space-y-4">
          {pesanan.map((o) => {
            const aktifIdx = indeksTahap(o.status)
            return (
              <Card key={o.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">Pesanan #{o.nomor}</span>
                      <Badge nada={NADA_STATUS_PESANAN[o.status]}>{LABEL_STATUS_PESANAN[o.status]}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatTanggal(o.created_at)} · {LABEL_METODE_AMBIL[o.metode_ambil]} · Bayar{' '}
                      {o.metode_bayar.toUpperCase()}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Total</div>
                    <div className="tabular text-lg font-extrabold text-brand-700">{formatRupiah(o.total)}</div>
                  </div>
                </div>

                {/* Progres Status */}
                {o.status !== 'dibatalkan' ? (
                  <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                    {TAHAP.map((t, idx) => {
                      const lewat = aktifIdx >= idx
                      return (
                        <div
                          key={t.status}
                          className={`rounded-xl border px-2 py-2 font-semibold ${
                            lewat
                              ? 'border-brand-200 bg-brand-50 text-brand-800'
                              : 'border-slate-100 bg-slate-50 text-slate-400'
                          }`}
                        >
                          <div className="flex items-center justify-center gap-1">
                            {idx === 3 && lewat ? (
                              <CheckCircle2 className="size-3.5 text-mint-600" />
                            ) : idx === 2 && lewat ? (
                              <PackageCheck className="size-3.5 text-brand-600" />
                            ) : (
                              <Clock className="size-3.5" />
                            )}
                            <span>{t.label}</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <XCircle className="size-4 shrink-0" />
                    <span>{o.alasan_batal ?? 'Pesanan dibatalkan.'}</span>
                  </div>
                )}

                {/* Daftar Item */}
                <ul className="divide-y divide-slate-100 text-sm">
                  {o.customer_order_items.map((it) => (
                    <li key={it.id} className="flex items-center justify-between gap-2 py-2">
                      <div>
                        <span className="font-medium text-slate-800">{it.nama_produk}</span>
                        <span className="ml-2 text-xs text-slate-500">
                          {it.qty} {it.satuan} × {formatRupiah(it.harga_jual)}
                        </span>
                      </div>
                      <span className="tabular font-semibold text-slate-900">{formatRupiah(it.subtotal)}</span>
                    </li>
                  ))}
                </ul>

                {(o.alamat_kirim || o.catatan || o.status === 'menunggu') && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <div className="space-y-0.5">
                      {o.alamat_kirim && <p>Alamat kirim: <strong className="text-slate-800">{o.alamat_kirim}</strong></p>}
                      {o.catatan && <p>Catatan: {o.catatan}</p>}
                    </div>
                    {o.status === 'menunggu' && (
                      <form action={batalPesananPembeliAction}>
                        <input type="hidden" name="order_id" value={o.id} />
                        <button type="submit" className={btnDangerCls}>
                          Batalkan Pesanan
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
