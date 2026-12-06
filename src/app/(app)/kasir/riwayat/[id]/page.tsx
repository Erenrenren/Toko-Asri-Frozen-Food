import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { formatRupiah } from '@/lib/format'
import { ArrowLeft, History } from 'lucide-react'
import { TombolCetak } from './cetak'
import { Logo } from '@/components/logo'
import { Alert, Badge, PageHeader, btnGhostCls } from '@/components/ui'

const NAMA_METODE: Record<string, string> = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer' }
const waktu = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })

export default async function StrukPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ baru?: string }> }) {
  const { id } = await params
  const { baru } = await searchParams
  const supabase = await createClient()
  const { data: sale } = await supabase.from('sales').select('id, nomor, kasir_id, customer_id, poin, metode, total, bayar, kembalian, created_at').eq('id', id).maybeSingle()
  if (!sale) notFound()
  const [{ data: items }, { data: kasir }, { data: pelanggan }] = await Promise.all([
    supabase.from('sale_items').select('product_id, qty, harga_jual, products(nama)').eq('sale_id', id),
    sale.kasir_id ? supabase.from('profiles').select('nama').eq('id', sale.kasir_id).maybeSingle() : Promise.resolve({ data: null }),
    sale.customer_id ? supabase.from('customers').select('nama, tier, poin').eq('id', sale.customer_id).maybeSingle() : Promise.resolve({ data: null }),
  ])
  // satu produk bisa terambil dari beberapa batch: gabungkan per produk + harga
  const baris = new Map<string, { nama: string; qty: number; harga: number }>()
  for (const i of items ?? []) {
    const kunci = `${i.product_id}|${i.harga_jual}`
    const nama = (i.products as unknown as { nama: string } | null)?.nama ?? 'Produk'
    const b = baris.get(kunci) ?? { nama, qty: 0, harga: Number(i.harga_jual) }
    b.qty += i.qty
    baris.set(kunci, b)
  }
  const tier = pelanggan ? ({ reguler: 'Reguler', silver: 'Silver', gold: 'Gold' } as Record<string, string>)[pelanggan.tier] : null
  return (
    <div className="mx-auto max-w-md space-y-8">
      <div className="no-print">
        <PageHeader
          title="Struk transaksi"
          subtitle={`${waktu.format(new Date(sale.created_at))} WIB · ${NAMA_METODE[sale.metode]}`}
          kembali={
            <div className="mb-4 flex flex-wrap gap-2">
              <Link href="/kasir" className={btnGhostCls}>
                <ArrowLeft aria-hidden className="size-4" />
                Transaksi baru
              </Link>
              <Link href="/kasir/riwayat" className={btnGhostCls}>
                <History aria-hidden className="size-4" />
                Riwayat
              </Link>
            </div>
          }
        >
          <Badge nada="sukses">Lunas</Badge>
        </PageHeader>
      </div>

      {baru === '1' && (
        <div className="no-print">
          <Alert judul="Transaksi berhasil" ok={`Transaksi #${sale.nomor} tercatat. Struk siap dicetak.`} />
        </div>
      )}

      <article className="struk relative overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-card print:p-0 md:p-8">
        <div className="mb-6 flex justify-center print:hidden"><Logo ukuran={40} /></div>
        {/* Saat dicetak, latar gradien logo tidak ikut tercetak: pakai nama toko berupa teks */}
        <div className="mb-4 hidden text-center print:block">
          <div className="text-h2 font-bold text-text-primary">Toko Asri</div>
          <div className="text-caption font-semibold uppercase tracking-[0.16em] text-text-secondary">Frozen food</div>
        </div>

        <div className="flex items-center justify-between gap-4 border-y border-border py-4">
          <span className="text-caption font-semibold uppercase tracking-wide text-text-secondary">Bukti pembayaran</span>
          <span className="tabular text-title font-bold text-text-primary">#{sale.nomor}</span>
        </div>

        <div className="space-y-2 border-b border-dashed border-border py-4 text-body-sm">
          <div className="flex items-start justify-between gap-4">
            <span className="text-text-secondary">Waktu</span>
            <span className="tabular text-right font-semibold text-text-primary">{waktu.format(new Date(sale.created_at))} WIB</span>
          </div>
          {kasir?.nama && (
            <div className="flex items-start justify-between gap-4">
              <span className="text-text-secondary">Kasir</span>
              <span className="text-right font-semibold text-text-primary">{kasir.nama}</span>
            </div>
          )}
          {pelanggan && (
            <div className="flex items-start justify-between gap-4">
              <span className="text-text-secondary">Pelanggan</span>
              <span className="text-right font-semibold text-text-primary">{pelanggan.nama} ({tier})</span>
            </div>
          )}
        </div>

        <div className="space-y-2 py-4">
          {[...baris.values()].map((b, n) => (
            <div key={n} className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-body-sm font-semibold text-text-primary">{b.nama}</p>
                <p className="tabular text-caption text-text-secondary">{b.qty} × {formatRupiah(b.harga)}</p>
              </div>
              <span className="tabular shrink-0 text-body-sm font-semibold text-text-primary">{formatRupiah(b.qty * b.harga)}</span>
            </div>
          ))}
        </div>

        <div className="space-y-2 border-t border-dashed border-border pt-4 text-body-sm">
          <div className="flex items-baseline justify-between gap-4 text-h2 font-bold text-text-primary">
            <span>Total</span>
            <span className="tabular">{formatRupiah(Number(sale.total))}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-text-secondary">{NAMA_METODE[sale.metode]}</span>
            <span className="tabular font-semibold text-text-primary">{formatRupiah(Number(sale.bayar))}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-text-secondary">Kembalian</span>
            <span className="tabular font-semibold text-text-primary">{formatRupiah(Number(sale.kembalian))}</span>
          </div>
          {pelanggan && (
            <div className="mt-4 space-y-2 border-t border-dashed border-border pt-4 text-body-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-text-secondary">Poin didapat</span>
                <span className="tabular font-semibold text-status-success print:text-text-primary">+{sale.poin}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-text-secondary">Total poin saat ini</span>
                <span className="tabular font-semibold text-text-primary">{pelanggan.poin}</span>
              </div>
            </div>
          )}
        </div>

        <p className="mt-8 text-center text-caption text-text-secondary">
          Terima kasih sudah berbelanja!<br />
          Toko Asri · Fresh Quality, Frozen Convenience
        </p>
      </article>

      <div className="no-print grid gap-2 sm:grid-cols-2">
        <Link href="/kasir/riwayat" className={`${btnGhostCls} justify-center`}>Kembali ke riwayat</Link>
        <TombolCetak />
      </div>
    </div>
  )
}
