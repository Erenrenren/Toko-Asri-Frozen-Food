'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useMemo, useState } from 'react'
import { ChevronRight, Minus, Plus, Search, ShoppingCart, Snowflake } from 'lucide-react'
import { Badge, Card, EmptyState, btnCls, btnGhostCls, inputCls, pilCls } from '@/components/ui'
import { formatRupiah } from '@/lib/format'
import { KATEGORI_PRODUK } from '@/lib/produk'
import { hitungTotalKeranjang, type ItemKeranjangPembeli } from '@/lib/pesanan'
import { useKeranjang } from './use-keranjang'

export type ProdukKatalog = {
  product_id: string
  sku: string
  nama: string
  satuan: string
  harga_jual: number
  stok_tersedia: number
  gambar_url: string | null
  kategori: string | null
}

export function GambarProduk({ src, nama }: { src: string | null; nama: string }) {
  const [gagal, setGagal] = useState(false)
  if (!src || gagal) {
    return (
      <div className="grid aspect-[4/3] w-full place-items-center bg-gradient-to-br from-brand-50 via-ice to-brand-100 text-brand-300">
        <Snowflake aria-hidden className="size-14" strokeWidth={1.3} />
      </div>
    )
  }
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden bg-brand-50">
      <Image
        src={src}
        alt={`Gambar ${nama}`}
        width={800}
        height={600}
        unoptimized
        loading="lazy"
        onError={() => setGagal(true)}
        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
      />
    </div>
  )
}

export function KatalogTokoClient({ produk }: { produk: ProdukKatalog[] }) {
  const { keranjang, ubah } = useKeranjang()
  const [cari, setCari] = useState('')
  const [filterStok, setFilterStok] = useState<'semua' | 'tersedia'>('tersedia')
  const [kategori, setKategori] = useState<string>('Semua')
  // Chip kategori hanya untuk kategori yang punya produk, urut sesuai daftar baku.
  const daftarKategori = useMemo(
    () => KATEGORI_PRODUK.filter((k) => produk.some((p) => p.kategori === k)),
    [produk],
  )

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase()
    return produk.filter((p) => {
      if (filterStok === 'tersedia' && p.stok_tersedia <= 0) return false
      if (kategori !== 'Semua' && p.kategori !== kategori) return false
      if (!q) return true
      return p.nama.toLowerCase().includes(q) || (p.kategori ?? '').toLowerCase().includes(q)
    })
  }, [produk, cari, filterStok, kategori])

  const itemKeranjang: ItemKeranjangPembeli[] = useMemo(() => {
    const out: ItemKeranjangPembeli[] = []
    for (const p of produk) {
      const qty = keranjang[p.product_id] ?? 0
      if (qty > 0) out.push({ ...p, qty })
    }
    return out
  }, [produk, keranjang])

  const totalBelanja = hitungTotalKeranjang(itemKeranjang)
  const totalUnit = itemKeranjang.reduce((a, x) => a + x.qty, 0)

  function ubahQty(p: Pick<ProdukKatalog, 'product_id' | 'stok_tersedia'>, delta: number) {
    ubah(p.product_id, delta, p.stok_tersedia)
  }

  return (
    <div className="pb-24">
      <div className="space-y-4">
        <Card className="!p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari nugget, sosis, dori, es krim..."
                className={`${inputCls} !mt-0 pl-9`}
              />
            </div>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setFilterStok('tersedia')} className={pilCls(filterStok === 'tersedia')}>
                Tersedia ({produk.filter((p) => p.stok_tersedia > 0).length})
              </button>
              <button type="button" onClick={() => setFilterStok('semua')} className={pilCls(filterStok === 'semua')}>
                Semua ({produk.length})
              </button>
            </div>
          </div>
          {daftarKategori.length > 0 && (
            <div role="group" aria-label="Kategori produk" className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
              {['Semua', ...daftarKategori].map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={kategori === k}
                  onClick={() => setKategori(k)}
                  className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition ${
                    kategori === k
                      ? 'border-navy-800 bg-navy-800 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-800'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          )}
        </Card>

        {tersaring.length === 0 ? (
          <Card>
            <EmptyState
              judul="Produk tidak ditemukan"
              teks="Coba ubah kata kunci pencarian atau pilih filter Semua produk."
              ikon={<Snowflake className="size-6" />}
            />
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
            {tersaring.map((p) => {
              const qty = keranjang[p.product_id] ?? 0
              const habis = p.stok_tersedia <= 0
              const terbatas = !habis && p.stok_tersedia <= 5
              return (
                <Card key={p.product_id} className="group flex flex-col overflow-hidden !p-0 transition hover:shadow-pop">
                  <div className="relative">
                    <Link href={`/toko/produk/${p.product_id}`} tabIndex={-1} aria-hidden className="block">
                      <GambarProduk src={p.gambar_url} nama={p.nama} />
                    </Link>
                    <div className="absolute right-3 top-3">
                      {habis ? (
                        <Badge nada="bahaya">Stok habis</Badge>
                      ) : terbatas ? (
                        <Badge nada="peringatan">Sisa {p.stok_tersedia} {p.satuan}</Badge>
                      ) : (
                        <Badge nada="sukses">Tersedia</Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <div>
                      {p.kategori && <p className="text-xs font-semibold text-slate-500">{p.kategori}</p>}
                      <h2 className="mt-0.5 text-base font-bold text-slate-900">
                        <Link href={`/toko/produk/${p.product_id}`} className="rounded hover:text-brand-800 hover:underline">
                          {p.nama}
                        </Link>
                      </h2>
                      <p className="tabular mt-1 text-lg font-extrabold text-brand-700">
                        {formatRupiah(p.harga_jual)}
                        <span className="text-xs font-normal text-slate-500"> / {p.satuan}</span>
                      </p>
                    </div>

                    <div className="border-t border-slate-100 pt-3">
                      {habis ? (
                        <button type="button" disabled className={`${btnGhostCls} w-full justify-center`}>
                          Sedang habis
                        </button>
                      ) : qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => ubahQty(p, 1)}
                          className={`${btnCls} w-full`}
                        >
                          <Plus aria-hidden className="size-4" /> Tambah
                        </button>
                      ) : (
                        <div className="flex items-center justify-between gap-1 rounded-2xl bg-brand-50 p-1">
                          <button
                            type="button"
                            onClick={() => ubahQty(p, -1)}
                            aria-label={`Kurangi ${p.nama}`}
                            className="grid size-11 place-items-center rounded-xl bg-white text-slate-700 shadow-xs transition hover:bg-slate-50"
                          >
                            <Minus className="size-4" />
                          </button>
                          <span aria-live="polite" className="tabular min-w-0 text-center text-base font-extrabold leading-none text-brand-900">
                            {qty}
                            <span className="sr-only"> {p.satuan} {p.nama} di keranjang</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => ubahQty(p, 1)}
                            disabled={qty >= p.stok_tersedia}
                            aria-label={`Tambah ${p.nama}`}
                            className="grid size-11 place-items-center rounded-xl bg-brand-700 text-white shadow-xs transition hover:bg-brand-800 disabled:opacity-40"
                          >
                            <Plus className="size-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      {totalUnit > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 px-4 sm:bottom-6">
          <Link
            href="/toko/keranjang"
            className="pointer-events-auto mx-auto flex min-h-14 max-w-xl items-center justify-between gap-3 rounded-2xl bg-navy-800 px-5 py-3 text-white shadow-float transition hover:bg-navy-600"
          >
            <span className="flex items-center gap-3">
              <span className="relative grid size-10 place-items-center rounded-xl bg-white/10">
                <ShoppingCart aria-hidden className="size-5" />
                <span className="tabular absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-sky-300 px-1 text-xs font-bold text-navy-800">{totalUnit}</span>
              </span>
              <span>
                <span className="block text-xs text-sky-200">{itemKeranjang.length} produk di keranjang</span>
                <span className="tabular block text-base font-extrabold">{formatRupiah(totalBelanja)}</span>
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-sm font-bold">Lanjut checkout <ChevronRight aria-hidden className="size-4" /></span>
          </Link>
        </div>
      )}
    </div>
  )
}
