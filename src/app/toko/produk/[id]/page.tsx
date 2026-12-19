import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Snowflake, Store } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { Badge, Card } from '@/components/ui'
import { formatRupiah } from '@/lib/format'
import { ambilKatalog } from '../../data'
import { GambarProduk } from '../../katalog-client'
import { AksiProduk } from './aksi-produk'

export default async function DetailProdukPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { produk } = await ambilKatalog(supabase)
  const p = produk.find((x) => x.product_id === id)
  if (!p) notFound()
  const lain = produk.filter((x) => x.product_id !== p.product_id && x.kategori === p.kategori && x.stok_tersedia > 0).slice(0, 4)

  return (
    <div className="space-y-6">
      <Link href="/toko" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
        <ArrowLeft aria-hidden className="size-4" /> Kembali ke katalog
      </Link>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden !p-0"><GambarProduk src={p.gambar_url} nama={p.nama} /></Card>
        <Card className="space-y-5">
          <div>
            {p.kategori && <p className="text-sm font-semibold text-slate-600">{p.kategori}</p>}
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">{p.nama}</h1>
            <p className="tabular mt-2 text-2xl font-extrabold text-brand-700">
              {formatRupiah(p.harga_jual)} <span className="text-sm font-normal text-slate-600">/ {p.satuan}</span>
            </p>
            <div className="mt-3">
              {p.stok_tersedia <= 0 ? <Badge nada="bahaya">Stok habis</Badge> : p.stok_tersedia <= 5 ? <Badge nada="peringatan">Sisa {p.stok_tersedia} {p.satuan}</Badge> : <Badge nada="sukses">Tersedia {p.stok_tersedia} {p.satuan}</Badge>}
            </div>
          </div>
          <ul className="space-y-2.5 border-y border-slate-100 py-4 text-sm text-slate-700">
            <li className="flex items-start gap-2.5"><Snowflake aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-700" /> Simpan di freezer −18 °C. Jangan dibekukan ulang setelah dicairkan.</li>
            <li className="flex items-start gap-2.5"><Store aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-700" /> Stok dikirim dari batch dengan kedaluwarsa terdekat lebih dulu (FEFO).</li>
          </ul>
          <AksiProduk id={p.product_id} nama={p.nama} satuan={p.satuan} harga={p.harga_jual} stok={p.stok_tersedia} />
        </Card>
      </div>
      {lain.length > 0 && (
        <section aria-labelledby="judul-lain" className="space-y-3">
          <h2 id="judul-lain" className="text-lg font-bold text-slate-900">Produk {p.kategori?.toLowerCase()} lainnya</h2>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {lain.map((x) => (
              <li key={x.product_id}>
                <Link href={`/toko/produk/${x.product_id}`} className="block overflow-hidden rounded-[1.25rem] border border-slate-200/70 bg-white shadow-card transition hover:shadow-pop">
                  <GambarProduk src={x.gambar_url} nama={x.nama} />
                  <span className="block p-3">
                    <span className="block truncate text-sm font-bold text-slate-900">{x.nama}</span>
                    <span className="tabular block text-sm font-extrabold text-brand-700">{formatRupiah(x.harga_jual)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
