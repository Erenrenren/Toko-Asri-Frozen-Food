import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { formatRupiah, formatTanggal } from '@/lib/format'
import { rentangPeriode, type KodePeriode } from '@/lib/periode'
import { Banner, BarisKosong, Card, KpiCard, PageHeader, SectionTitle, Table, pilCls } from '@/components/ui'
import { GrafikHarian } from '@/components/grafik'
import { Calculator, Coins, PackageX, Receipt, TrendingUp, Wallet } from 'lucide-react'

const PILIHAN: { kode: KodePeriode; label: string }[] = [
  { kode: 'hari-ini', label: 'Hari ini' },
  { kode: '7-hari', label: '7 hari' },
  { kode: '30-hari', label: '30 hari' },
  { kode: 'bulan-ini', label: 'Bulan ini' },
]

type Hari = { tanggal: string; jumlah_transaksi: number; penjualan: number; hpp: number; laba_kotor: number; kerugian_stok: number }
type ProdukLaporan = { product_id: string; nama: string; qty_terjual: number; penjualan: number; hpp: number; laba_kotor: number }

export default async function LaporanPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams
  const kode: KodePeriode = PILIHAN.some((x) => x.kode === p) ? (p as KodePeriode) : '7-hari'
  const { dari, sampai } = rentangPeriode(kode)
  const supabase = await createClient()
  const [h, pr] = await Promise.all([
    supabase.rpc('laporan_keuangan', { p_dari: dari, p_sampai: sampai }),
    supabase.rpc('laporan_produk', { p_dari: dari, p_sampai: sampai }),
  ])
  const galat = h.error?.message ?? pr.error?.message
  const hari: Hari[] = ((h.data as Hari[] | null) ?? []).map((x) => ({
    ...x, penjualan: Number(x.penjualan), hpp: Number(x.hpp), laba_kotor: Number(x.laba_kotor), kerugian_stok: Number(x.kerugian_stok),
  }))
  const produk: ProdukLaporan[] = ((pr.data as ProdukLaporan[] | null) ?? []).map((x) => ({
    ...x, qty_terjual: Number(x.qty_terjual), penjualan: Number(x.penjualan), hpp: Number(x.hpp), laba_kotor: Number(x.laba_kotor),
  }))

  const jumlah = (f: (x: Hari) => number) => hari.reduce((a, x) => a + f(x), 0)
  const penjualan = jumlah((x) => x.penjualan)
  const hpp = jumlah((x) => x.hpp)
  const laba = penjualan - hpp
  const rugi = jumlah((x) => x.kerugian_stok)
  const transaksi = jumlah((x) => x.jumlah_transaksi)
  const margin = penjualan > 0 ? (laba / penjualan) * 100 : 0
  const marginTeks = `${margin.toFixed(1).replace('.', ',')}%`

  return (
    <div className="space-y-8">
      <PageHeader
        title="Laporan Keuangan"
        subtitle={`${dari === sampai ? formatTanggal(dari) : `${formatTanggal(dari)} s/d ${formatTanggal(sampai)}`} (WIB) · laba kotor = penjualan − HPP`}
      />

      <div role="group" aria-label="Filter periode" className="flex flex-wrap gap-2">
        {PILIHAN.map((x) => (
          <Link key={x.kode} href={`/laporan?p=${x.kode}`}
            className={pilCls(kode === x.kode)}>{x.label}</Link>
        ))}
      </div>

      <Banner error={galat} judul="Laporan tidak dapat dimuat" />

      <section aria-label="Ringkasan keuangan" className="space-y-4">
        <SectionTitle keterangan="Angka utama periode ini: omzet dan laba kotor menjadi fokus.">Ringkasan keuangan</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard judul="Omzet penjualan" nilai={formatRupiah(penjualan)} ikon={<Wallet aria-hidden className="size-5" />} keterangan={`${transaksi} transaksi`} indeks={0} />
          <KpiCard judul="Laba kotor" nilai={formatRupiah(laba)} ikon={<TrendingUp aria-hidden className="size-5" />} keterangan={`Margin ${marginTeks}`} nada="sukses" indeks={1} />
          <KpiCard judul="Transaksi" nilai={String(transaksi)} ikon={<Receipt aria-hidden className="size-5" />} nada="info" indeks={2} />
          <KpiCard judul="Kerugian stok" nilai={formatRupiah(rugi)} ikon={<PackageX aria-hidden className="size-5" />} keterangan="Rusak, kedaluwarsa, hilang" nada="bahaya" indeks={3} />
        </div>
        <Card>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <p className="text-caption font-semibold uppercase tracking-wide text-text-secondary">HPP (harga pokok penjualan)</p>
              <p className="tabular flex items-center gap-2 text-title font-bold text-text-primary"><Coins aria-hidden className="size-4 text-text-secondary" />{formatRupiah(hpp)}</p>
            </div>
            <div className="space-y-2">
              <p className="text-caption font-semibold uppercase tracking-wide text-text-secondary">Margin laba kotor</p>
              <p className="tabular flex items-center gap-2 text-title font-bold text-text-primary"><Calculator aria-hidden className="size-4 text-text-secondary" />{marginTeks}</p>
            </div>
            <div className="space-y-2">
              <p className="text-caption font-semibold uppercase tracking-wide text-text-secondary">Laba setelah kerugian stok</p>
              <p className={`tabular flex items-center gap-2 text-title font-bold ${laba - rugi < 0 ? 'text-status-error' : 'text-text-primary'}`}>
                <TrendingUp aria-hidden className="size-4" />
                {formatRupiah(laba - rugi)}
              </p>
            </div>
          </div>
        </Card>
      </section>

      <section className="space-y-4">
        <SectionTitle keterangan="Perbandingan omzet dan laba kotor per hari dalam periode ini.">Omzet harian</SectionTitle>
        <GrafikHarian data={hari} />
      </section>

      <section className="space-y-4">
        <SectionTitle keterangan="Sepuluh produk dengan laba kotor terbesar.">Produk berdasarkan laba kotor</SectionTitle>
        <Table head={['Produk', 'Terjual', 'Penjualan', 'HPP', 'Laba kotor']}>
          {produk.length === 0 && <BarisKosong colSpan={5}>Belum ada penjualan pada periode ini.</BarisKosong>}
          {produk.slice(0, 10).map((x) => (
            <tr key={x.product_id}>
              <td className="px-4 py-4 font-medium text-text-primary">{x.nama}</td>
              <td className="whitespace-nowrap px-4 py-4 text-right tabular text-text-secondary">{x.qty_terjual}</td>
              <td className="whitespace-nowrap px-4 py-4 text-right tabular text-text-primary">{formatRupiah(x.penjualan)}</td>
              <td className="whitespace-nowrap px-4 py-4 text-right tabular text-text-secondary">{formatRupiah(x.hpp)}</td>
              <td className="whitespace-nowrap px-4 py-4 text-right tabular font-semibold text-status-success">{formatRupiah(x.laba_kotor)}</td>
            </tr>
          ))}
        </Table>
      </section>

      <section className="space-y-4">
        <SectionTitle keterangan="Rincian omzet, HPP, laba kotor, dan kerugian per tanggal.">Laporan harian</SectionTitle>
        <Table head={['Tanggal', 'Transaksi', 'Penjualan', 'HPP', 'Laba kotor', 'Kerugian']}>
          {hari.length === 0 && <BarisKosong colSpan={6}>Belum ada data harian pada periode ini.</BarisKosong>}
          {hari.map((x) => (
            <tr key={x.tanggal}>
              <td className="whitespace-nowrap px-4 py-4 text-right tabular text-text-secondary">{formatTanggal(x.tanggal)}</td>
              <td className="whitespace-nowrap px-4 py-4 text-right tabular text-text-secondary">{x.jumlah_transaksi}</td>
              <td className="whitespace-nowrap px-4 py-4 text-right tabular font-semibold text-text-primary">{formatRupiah(x.penjualan)}</td>
              <td className="whitespace-nowrap px-4 py-4 text-right tabular text-text-secondary">{formatRupiah(x.hpp)}</td>
              <td className="whitespace-nowrap px-4 py-4 text-right tabular font-semibold text-status-success">{formatRupiah(x.laba_kotor)}</td>
              <td className="whitespace-nowrap px-4 py-4 text-right tabular text-status-error">{formatRupiah(x.kerugian_stok)}</td>
            </tr>
          ))}
        </Table>
      </section>
    </div>
  )
}
