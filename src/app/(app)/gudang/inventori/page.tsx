import Link from 'next/link'
import { Boxes, CalendarX2, Clock } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { expiryStatus, hariIniJakarta, type StatusKedaluwarsa } from '@/lib/expiry'
import { formatTanggal } from '@/lib/format'
import { Badge, BarisKosong, KpiCard, PageHeader, SectionTitle, Table, nadaBatch, nadaStok, pilCls } from '@/components/ui'

type Filter = 'semua' | 'hampir' | 'kedaluwarsa'

const LENCANA: Record<StatusKedaluwarsa, string> = {
  kedaluwarsa: 'Kedaluwarsa',
  hampir: 'Hampir kedaluwarsa',
  aman: 'Aman',
}

const FILTER: { kode: Filter; label: string }[] = [
  { kode: 'semua', label: 'Semua batch' },
  { kode: 'hampir', label: 'Hampir kedaluwarsa' },
  { kode: 'kedaluwarsa', label: 'Kedaluwarsa' },
]

const PESAN_KOSONG: Record<Filter, string> = {
  semua: 'Belum ada batch dengan stok tersedia.',
  hampir: 'Tidak ada batch yang hampir kedaluwarsa.',
  kedaluwarsa: 'Tidak ada batch yang sudah kedaluwarsa.',
}

const sisaHari = (tgl: string, hariIni: Date) => {
  const [y, m, d] = tgl.slice(0, 10).split('-').map(Number)
  const hariIniUtc = Date.UTC(hariIni.getFullYear(), hariIni.getMonth(), hariIni.getDate())
  return Math.round((Date.UTC(y, m - 1, d) - hariIniUtc) / 86_400_000)
}

export default async function InventoriPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f } = await searchParams
  const filter: Filter = f === 'hampir' || f === 'kedaluwarsa' ? f : 'semua'
  const supabase = await createClient()
  const [{ data: produk }, { data: batch }] = await Promise.all([
    supabase.from('products').select('id, sku, nama, satuan, min_stock, aktif').order('nama'),
    supabase.from('batches').select('id, product_id, kode_batch, qty, tgl_kedaluwarsa, products(nama, sku, satuan), storage_locations(nama, tipe, suhu_min, suhu_maks)')
      .gt('qty', 0).order('tgl_kedaluwarsa', { ascending: true }),
  ])
  const hariIni = hariIniJakarta()
  const semuaBatch = (batch ?? []).map((b) => ({ ...b, status: expiryStatus(b.tgl_kedaluwarsa, hariIni) }))
  const tampil = semuaBatch.filter((b) => filter === 'semua' || b.status === filter)

  const stok = new Map<string, { total: number; layak: number }>()
  for (const b of semuaBatch) {
    const s = stok.get(b.product_id) ?? { total: 0, layak: 0 }
    s.total += b.qty
    if (b.status !== 'kedaluwarsa') s.layak += b.qty
    stok.set(b.product_id, s)
  }
  const jumlah = (s: StatusKedaluwarsa) => semuaBatch.filter((b) => b.status === s).length
  const produkAktif = (produk ?? []).filter((p) => p.aktif)

  return (
    <div className="space-y-8">
      <PageHeader
        title="Inventori Gudang"
        subtitle="Stok layak jual dan stok per batch, diurutkan dari kedaluwarsa terdekat (FEFO)."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          indeks={1}
          judul="Batch aktif"
          nilai={String(semuaBatch.length)}
          ikon={<Boxes className="size-5" />}
          keterangan="Batch dengan stok tersedia"
        />
        <KpiCard
          indeks={2}
          judul="Hampir kedaluwarsa"
          nilai={String(jumlah('hampir'))}
          ikon={<Clock className="size-5" />}
          nada="peringatan"
          keterangan="≤ 14 hari ke depan"
        />
        <KpiCard
          indeks={3}
          judul="Sudah kedaluwarsa"
          nilai={String(jumlah('kedaluwarsa'))}
          ikon={<CalendarX2 className="size-5" />}
          nada="bahaya"
          keterangan="Perlu penyesuaian stok"
        />
      </div>

      <section className="space-y-4">
        <SectionTitle keterangan="Ringkasan stok dari seluruh batch yang masih tersedia.">
          Stok per produk
        </SectionTitle>
        <Table
          caption="Stok produk aktif"
          head={['SKU', 'Produk', 'Stok layak jual', 'Total stok', 'Minimum', 'Status stok']}
          minWidth={760}
        >
          {produkAktif.length === 0 && <BarisKosong colSpan={6}>Belum ada produk aktif.</BarisKosong>}
          {produkAktif.map((p) => {
            const s = stok.get(p.id) ?? { total: 0, layak: 0 }
            const statusStok = s.total === 0 ? 'habis' : s.total <= p.min_stock ? 'terbatas' : 'tersedia'
            const teksStok = statusStok === 'habis' ? 'Stok habis' : statusStok === 'terbatas' ? 'Di bawah minimum' : 'Stok cukup'
            return (
              <tr key={p.id}>
                <td className="px-4 py-2 text-caption">{p.sku}</td>
                <td className="px-4 py-2 font-medium">{p.nama}</td>
                <td className="px-4 py-2 tabular text-right">{s.layak} {p.satuan}</td>
                <td className="px-4 py-2 tabular text-right">{s.total}</td>
                <td className="px-4 py-2 tabular text-right">{p.min_stock}</td>
                <td className="px-4 py-2"><Badge nada={nadaStok(statusStok)}>{teksStok}</Badge></td>
              </tr>
            )
          })}
        </Table>
      </section>

      <section className="space-y-4">
        <SectionTitle
          keterangan="Kedaluwarsa terdekat ditampilkan lebih awal agar stok dipakai lebih dulu."
          aksi={
            <div className="flex flex-wrap gap-2">
              {FILTER.map((x) => (
                <Link
                  key={x.kode}
                  href={x.kode === 'semua' ? '/gudang/inventori' : `/gudang/inventori?f=${x.kode}`}
                  className={pilCls(filter === x.kode)}
                >
                  {x.label}
                </Link>
              ))}
            </div>
          }
        >
          Batch
        </SectionTitle>
        <Table
          caption="Batch dengan stok tersedia"
          head={['Produk', 'Kode batch', 'Qty', 'Sisa hari', 'Lokasi / suhu', 'Kedaluwarsa', 'Status batch']}
          minWidth={960}
        >
          {tampil.length === 0 && <BarisKosong colSpan={7}>{PESAN_KOSONG[filter]}</BarisKosong>}
          {tampil.map((b) => {
            const prod = b.products as unknown as { nama: string; satuan: string } | null
            const lok = b.storage_locations as unknown as { nama: string; tipe: string; suhu_min: number | null; suhu_maks: number | null } | null
            const nadaSuhu = lok?.tipe === 'freezer' ? 'suhu-freezer' : lok?.tipe === 'chiller' ? 'suhu-chiller' : 'suhu-kering'
            const teksSuhu = lok?.tipe === 'freezer' ? 'Freezer' : lok?.tipe === 'chiller' ? 'Chiller' : 'Kering'
            const sisa = sisaHari(b.tgl_kedaluwarsa, hariIni)
            return (
              <tr key={b.id}>
                <td className="px-4 py-2 font-medium">{prod?.nama ?? '–'}</td>
                <td className="px-4 py-2 text-caption">{b.kode_batch}</td>
                <td className="px-4 py-2 tabular text-right">{b.qty} {prod?.satuan}</td>
                <td className={`px-4 py-2 tabular text-right ${b.status === 'kedaluwarsa' ? 'text-status-error' : 'text-text-primary'}`}>
                  {sisa > 0 ? `${sisa} hari` : sisa === 0 ? '0 hari' : `Lewat ${Math.abs(sisa)} hari`}
                </td>
                <td className="px-4 py-2">
                  <div className="flex flex-col gap-2">
                    <span className="font-medium">{lok?.nama ?? '–'}</span>
                    {lok && (
                      <div className="flex flex-wrap items-center gap-2 text-caption text-text-secondary">
                        <Badge nada={nadaSuhu}>{teksSuhu}</Badge>
                        <span className="tabular">{lok.suhu_min ?? '–'} s/d {lok.suhu_maks ?? '–'} °C</span>
                      </div>
                    )}
                  </div>
                </td>
                <td className="px-4 py-2 tabular text-right">{formatTanggal(b.tgl_kedaluwarsa)}</td>
                <td className="px-4 py-2"><Badge nada={nadaBatch(b.status)}>{LENCANA[b.status]}</Badge></td>
              </tr>
            )
          })}
        </Table>
      </section>
    </div>
  )
}
