import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft, CheckCircle2, Clock, MessageCircle, PackageCheck, ShoppingBag, XCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getSessionProfile } from '@/lib/auth'
import { formatRupiah, formatTanggal } from '@/lib/format'
import {
  LABEL_METODE_AMBIL,
  LABEL_STATUS_PESANAN,
  NADA_STATUS_PESANAN,
  kodeAmbil,
  slotDariCatatan,
  type MetodeAmbil,
  type StatusPesanan,
} from '@/lib/pesanan'
import { Badge, Banner, Card, EmptyState, PageHeader, btnCls, btnDangerCls, btnGhostCls, btnWaCls } from '@/components/ui'
import { linkWhatsapp } from '@/lib/loyalty'
import { batalPesananPembeliAction } from '../actions'
import { PesanLagi } from './pesan-lagi'

type OrderItemRow = {
  id: string
  product_id: string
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

type Tab = 'aktif' | 'selesai' | 'dibatalkan'
const TAB: { kode: Tab; label: string; cocok: (s: StatusPesanan) => boolean }[] = [
  { kode: 'aktif', label: 'Berjalan', cocok: (s) => s === 'menunggu' || s === 'diproses' || s === 'siap_diambil' },
  { kode: 'selesai', label: 'Selesai', cocok: (s) => s === 'selesai' },
  { kode: 'dibatalkan', label: 'Dibatalkan', cocok: (s) => s === 'dibatalkan' },
]

// Nomor WhatsApp toko diatur lewat env (format 62…); tombol WA disembunyikan bila belum diisi.
const WA_TOKO = process.env.NEXT_PUBLIC_WA_TOKO ?? ''

export default async function PesananPembeliPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; tab?: string }>
}) {
  const { ok, error, tab: tabParam } = await searchParams
  const tab: Tab = TAB.some((t) => t.kode === tabParam) ? (tabParam as Tab) : 'aktif'
  const profil = await getSessionProfile()
  if (!profil) redirect('/login')
  if (profil.peran !== 'pembeli') redirect('/pesanan')

  const supabase = await createClient()
  const { data, error: qErr } = await supabase
    .from('customer_orders')
    .select(
      'id, nomor, metode_bayar, metode_ambil, alamat_kirim, catatan, status, total, alasan_batal, created_at, customer_order_items(id, product_id, nama_produk, satuan, qty, harga_jual, subtotal)',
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

  const tabAktif = TAB.find((t) => t.kode === tab)!
  const tampil = pesanan.filter((o) => tabAktif.cocok(o.status))

  return (
    <div className="space-y-5">
      <PageHeader title="Pesanan saya" subtitle={`Pesanan atas nama ${profil.nama} di Toko Asri Frozen Food.`}>
        <Link href="/toko" className={`${btnGhostCls} max-sm:hidden`}>
          <ArrowLeft aria-hidden className="size-4" /> Katalog
        </Link>
      </PageHeader>

      <Banner ok={ok} error={error ?? qErr?.message} />

      <nav aria-label="Saring pesanan" className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 shadow-card">
        {TAB.map((t) => {
          const n = pesanan.filter((o) => t.cocok(o.status)).length
          const aktif = t.kode === tab
          return (
            <Link
              key={t.kode}
              href={`/toko/pesanan?tab=${t.kode}`}
              aria-current={aktif ? 'page' : undefined}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition ${aktif ? 'bg-navy-800 text-white' : 'text-slate-700 hover:bg-slate-50'}`}
            >
              {t.label} <span className={`tabular rounded-full px-1.5 text-xs ${aktif ? 'bg-white/15' : 'bg-slate-100'}`}>{n}</span>
            </Link>
          )
        })}
      </nav>

      {tampil.length === 0 ? (
        <Card>
          <EmptyState
            judul={pesanan.length === 0 ? 'Belum ada pesanan' : `Tidak ada pesanan ${tabAktif.label.toLowerCase()}`}
            teks={pesanan.length === 0 ? 'Mulai belanja frozen food di katalog untuk melihat status pesanan di sini.' : 'Pesanan lain ada di tab sebelah.'}
            ikon={<ShoppingBag className="size-6" />}
          >
            <Link href="/toko" className={`${btnCls} mt-2`}>Belanja sekarang</Link>
          </EmptyState>
        </Card>
      ) : (
        <div className="space-y-4">
          {tampil.map((o) => {
            const aktifIdx = indeksTahap(o.status)
            const { slot, sisa } = slotDariCatatan(o.catatan)
            const kode = kodeAmbil(o.nomor, o.id)
            const wa = linkWhatsapp(WA_TOKO, `Halo Toko Asri, saya mau tanya pesanan ${kode}.`)
            return (
              <Card key={o.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-slate-900">Pesanan #{o.nomor}</span>
                      <Badge nada={NADA_STATUS_PESANAN[o.status]}>{LABEL_STATUS_PESANAN[o.status]}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {formatTanggal(o.created_at)} · {LABEL_METODE_AMBIL[o.metode_ambil]}{slot ? ` · ${slot}` : ''} · {o.metode_bayar.toUpperCase()}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-600">Total</div>
                    <div className="tabular text-lg font-extrabold text-slate-900">{formatRupiah(o.total)}</div>
                  </div>
                </div>

                {o.status !== 'dibatalkan' ? (
                  <ol aria-label="Tahap pesanan" className="flex items-start">
                    {TAHAP.map((t, idx) => {
                      const lewat = aktifIdx >= idx
                      const kini = aktifIdx === idx
                      return (
                        <li key={t.status} aria-current={kini ? 'step' : undefined} className="relative flex flex-1 flex-col items-center gap-1.5 text-center">
                          {idx > 0 && <span aria-hidden className={`absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2 ${lewat ? 'bg-brand-700' : 'bg-slate-200'}`} />}
                          <span className={`relative grid size-7 place-items-center rounded-full ring-4 ring-white ${lewat ? 'bg-brand-700 text-white' : 'bg-slate-200 text-slate-500'}`}>
                            {idx === 3 && lewat ? <CheckCircle2 aria-hidden className="size-4" /> : idx === 2 && lewat ? <PackageCheck aria-hidden className="size-4" /> : <Clock aria-hidden className="size-4" />}
                          </span>
                          <span className={`text-xs font-semibold ${kini ? 'text-brand-800' : lewat ? 'text-slate-700' : 'text-slate-500'}`}>{t.label}</span>
                        </li>
                      )
                    })}
                  </ol>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
                    <XCircle aria-hidden className="size-4 shrink-0" />
                    <span>{o.alasan_batal ?? 'Pesanan dibatalkan.'}</span>
                  </div>
                )}

                {(o.status === 'diproses' || o.status === 'siap_diambil') && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-navy-800 px-4 py-3 text-white">
                    <div>
                      <p className="text-xs text-sky-200">{o.metode_ambil === 'ambil_toko' ? 'Tunjukkan kode ini ke kasir' : 'Sebutkan kode ini ke kurir'}</p>
                      <p className="font-mono text-lg font-extrabold tracking-wide">{kode}</p>
                    </div>
                    {o.status === 'siap_diambil' && <Badge nada="sukses">Siap</Badge>}
                  </div>
                )}

                <ul className="divide-y divide-slate-100 text-sm">
                  {o.customer_order_items.map((it) => (
                    <li key={it.id} className="flex items-start justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800">{it.nama_produk}</p>
                        <p className="tabular text-xs text-slate-600">{it.qty} {it.satuan} × {formatRupiah(it.harga_jual)}</p>
                      </div>
                      <span className="tabular font-semibold text-slate-900">{formatRupiah(it.subtotal)}</span>
                    </li>
                  ))}
                </ul>

                {(o.alamat_kirim || sisa) && (
                  <div className="space-y-0.5 text-xs text-slate-600">
                    {o.alamat_kirim && <p>Alamat kirim: <strong className="text-slate-800">{o.alamat_kirim}</strong></p>}
                    {sisa && <p>Catatan: {sisa}</p>}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  {o.status === 'menunggu' && (o.metode_bayar === 'qris' || o.metode_bayar === 'transfer') && (
                    <Link href={`/toko/pesanan/${o.id}/bayar`} className={btnCls}>Cara bayar</Link>
                  )}
                  {wa && o.status !== 'selesai' && o.status !== 'dibatalkan' && (
                    <a href={wa} target="_blank" rel="noopener noreferrer" className={btnWaCls}>
                      <MessageCircle aria-hidden className="size-4" /> Chat toko
                    </a>
                  )}
                  {(o.status === 'selesai' || o.status === 'dibatalkan') && (
                    <PesanLagi item={o.customer_order_items.map((it) => ({ product_id: it.product_id, qty: it.qty }))} />
                  )}
                  {o.status === 'menunggu' && (
                    <form action={batalPesananPembeliAction} className="ml-auto">
                      <input type="hidden" name="order_id" value={o.id} />
                      <button type="submit" className={btnDangerCls}>Batalkan</button>
                    </form>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
