import Link from 'next/link'
import { ArrowRight, Receipt, Search, ShoppingCart, Wallet } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { formatRupiah } from '@/lib/format'
import { rentangPeriode } from '@/lib/periode'
import { Alert, BarisKosong, KpiCard, SectionTitle, Table } from '@/components/ui'

const waktu = new Intl.DateTimeFormat('id-ID', { timeStyle: 'short', timeZone: 'Asia/Jakarta' })
const NAMA_METODE: Record<string, string> = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer' }

// Beranda kasir: hanya penjualan MILIK kasir hari ini (dibatasi RLS). Tanpa laba, HPP, biaya, atau data agregat pelanggan.
export async function BerandaKasir({ nama }: { nama: string }) {
  const supabase = await createClient()
  const { dari } = rentangPeriode('hari-ini')
  const [y, m, d] = dari.split('-').map(Number)
  const besok = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)
  const { data, error } = await supabase.from('sales').select('id, nomor, total, metode, created_at')
    .gte('created_at', `${dari}T00:00:00+07:00`).lt('created_at', `${besok}T00:00:00+07:00`)
    .order('created_at', { ascending: false }).limit(500)
  const baris = data ?? []
  const total = baris.reduce((a, s) => a + Number(s.total), 0)

  return (
    <div className="space-y-8">
      <section className="reveal relative overflow-hidden rounded-3xl bg-gradient-to-br from-ink-900 via-ink-800 to-brand-800 p-6 text-white shadow-pop md:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-brand-400/20 blur-3xl" />
        <p className="text-label text-brand-200">Selamat bekerja</p>
        <h1 className="mt-2 text-h1 text-white md:text-display">Halo, {nama}</h1>
        <p className="mt-2 text-body-sm text-brand-100">Ringkasan penjualan Anda hari ini.</p>
        <div className="mt-6 flex flex-wrap gap-4">
          <Link href="/kasir" className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-surface px-6 text-label text-action-primary shadow-card transition hover:-translate-y-0.5 hover:bg-action-soft active:scale-[0.98] md:min-h-14">
            <ShoppingCart aria-hidden className="size-5" />Mulai transaksi<ArrowRight aria-hidden className="size-4" />
          </Link>
          <Link href="/pelanggan" className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-brand-200/40 bg-surface/10 px-6 text-label text-white backdrop-blur transition hover:bg-surface/20 active:scale-[0.98] md:min-h-14">
            <Search aria-hidden className="size-5" />Cari pelanggan
          </Link>
        </div>
      </section>

      <Alert error={error?.message} />

      <section aria-label="Ringkasan hari ini" className="space-y-4">
        <SectionTitle>Ringkasan hari ini</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <KpiCard indeks={1} judul="Total penjualan hari ini" nilai={formatRupiah(total)} ikon={<Wallet className="size-5" />} nada="sukses" />
          <KpiCard indeks={2} judul="Transaksi hari ini" nilai={String(baris.length)} ikon={<Receipt className="size-5" />} />
        </div>
      </section>

      <section className="space-y-4">
        <SectionTitle>Transaksi terakhir</SectionTitle>
        <Table head={['No.', 'Jam (WIB)', 'Metode', 'Total', '']} minWidth={640}>
          {baris.length === 0 && (
            <BarisKosong colSpan={5} ikon={<Receipt className="size-6" />}>Belum ada transaksi hari ini.</BarisKosong>
          )}
          {baris.slice(0, 5).map((s) => (
            <tr key={s.id} className="odd:bg-surface-muted/40">
              <td className="whitespace-nowrap px-4 py-4 font-mono text-caption text-text-secondary">#{s.nomor}</td>
              <td className="tabular whitespace-nowrap px-4 py-4 text-body-sm text-text-secondary">{waktu.format(new Date(s.created_at))}</td>
              <td className="whitespace-nowrap px-4 py-4 text-body-sm text-text-primary">{NAMA_METODE[s.metode]}</td>
              <td className="tabular whitespace-nowrap px-4 py-4 text-right text-body-sm font-semibold text-text-primary">{formatRupiah(Number(s.total))}</td>
              <td className="whitespace-nowrap px-4 py-4 text-right text-caption font-semibold text-action-primary hover:text-action-primary-hover">
                <Link href={`/kasir/riwayat/${s.id}`} className="hover:underline">Struk</Link>
              </td>
            </tr>
          ))}
        </Table>
      </section>
    </div>
  )
}
