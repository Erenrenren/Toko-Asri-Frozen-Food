'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Snowflake,
  Trash2,
} from 'lucide-react'
import { Badge, Banner, Card, EmptyState, btnCls, btnGhostCls, inputCls, pilCls } from '@/components/ui'
import { formatRupiah } from '@/lib/format'
import { KATEGORI_PRODUK } from '@/lib/produk'
import {
  hitungTotalKeranjang,
  type ItemKeranjangPembeli,
  type MetodeAmbil,
  type MetodeBayar,
} from '@/lib/pesanan'
import { buatPesananPembeliAction } from './actions'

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

function GambarProduk({ src, nama }: { src: string | null; nama: string }) {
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

export function KatalogTokoClient({
  produk,
  isPembeli,
  isPengelola,
  alamatAwal,
}: {
  produk: ProdukKatalog[]
  isPembeli: boolean
  isPengelola: boolean
  alamatAwal?: string
}) {
  const router = useRouter()
  const [cari, setCari] = useState('')
  const [filterStok, setFilterStok] = useState<'semua' | 'tersedia'>('tersedia')
  const [kategori, setKategori] = useState<string>('Semua')
  // Chip kategori hanya untuk kategori yang punya produk, urut sesuai daftar baku.
  const daftarKategori = useMemo(
    () => KATEGORI_PRODUK.filter((k) => produk.some((p) => p.kategori === k)),
    [produk],
  )
  const [keranjang, setKeranjang] = useState<Record<string, number>>({})
  const [metodeBayar, setMetodeBayar] = useState<MetodeBayar>('qris')
  const [metodeAmbil, setMetodeAmbil] = useState<MetodeAmbil>('ambil_toko')
  const [alamatKirim, setAlamatKirim] = useState(alamatAwal ?? '')
  const [catatan, setCatatan] = useState('')
  const [mengirim, setMengirim] = useState(false)
  const [galat, setGalat] = useState<string | undefined>()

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
    setGalat(undefined)
    setKeranjang((prev) => {
      const saat = prev[p.product_id] ?? 0
      const baru = Math.max(0, Math.min(p.stok_tersedia, saat + delta))
      const next = { ...prev }
      if (baru === 0) delete next[p.product_id]
      else next[p.product_id] = baru
      return next
    })
  }

  async function kirimPesanan(e: React.FormEvent) {
    e.preventDefault()
    if (!isPembeli || itemKeranjang.length === 0 || mengirim) return
    setMengirim(true)
    setGalat(undefined)
    const res = await buatPesananPembeliAction({
      items: itemKeranjang.map((x) => ({
        product_id: x.product_id,
        qty: x.qty,
        stok_tersedia: x.stok_tersedia,
        nama: x.nama,
      })),
      metodeBayar,
      metodeAmbil,
      alamatKirim: metodeAmbil === 'antar_lokal' ? alamatKirim : undefined,
      catatan,
    })
    setMengirim(false)
    if (!res.ok) {
      setGalat(res.error)
      return
    }
    setKeranjang({})
    setCatatan('')
    router.push('/toko/pesanan?ok=' + encodeURIComponent('Pesanan Anda berhasil dibuat dan sedang menunggu konfirmasi toko.'))
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
      {/* Kolom Katalog Produk */}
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
          <div className="grid gap-3.5 sm:grid-cols-2">
            {tersaring.map((p) => {
              const qty = keranjang[p.product_id] ?? 0
              const habis = p.stok_tersedia <= 0
              const terbatas = !habis && p.stok_tersedia <= 5
              return (
                <Card key={p.product_id} className="group flex flex-col overflow-hidden !p-0 transition hover:shadow-pop">
                  <div className="relative">
                    <GambarProduk src={p.gambar_url} nama={p.nama} />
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
                        <div className="flex items-center justify-between gap-2 rounded-xl bg-brand-50 p-1">
                          <button
                            type="button"
                            onClick={() => ubahQty(p, -1)}
                            aria-label={`Kurangi ${p.nama}`}
                            className="grid size-11 place-items-center rounded-xl bg-white text-slate-700 shadow-xs transition hover:bg-slate-50"
                          >
                            <Minus className="size-4" />
                          </button>
                          <span aria-live="polite" className="tabular text-sm font-bold text-brand-900">
                            {qty} {p.satuan}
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

      {/* Kolom Keranjang & Checkout Pembeli */}
      <aside className="lg:sticky lg:top-20">
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold text-slate-900">
              <ShoppingCart className="size-4 text-brand-600" /> Keranjang Pesanan
            </h2>
            <Badge nada="info" titik={false}>{totalUnit} item</Badge>
          </div>

          {galat && <Banner error={galat} />}

          {itemKeranjang.length === 0 ? (
            <div className="rounded-xl bg-ice p-5 text-center text-xs text-slate-500">
              <ShoppingBag className="mx-auto mb-2 size-6 text-brand-400" />
              Pilih produk frozen food di samping untuk mulai memesan.
            </div>
          ) : (
            <form onSubmit={kirimPesanan} className="space-y-4">
              <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto pr-1 text-sm">
                {itemKeranjang.map((item) => (
                  <li key={item.product_id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-800">{item.nama}</p>
                      <p className="tabular text-xs text-slate-500">
                        {item.qty} × {formatRupiah(item.harga_jual)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="tabular font-semibold text-slate-900">
                        {formatRupiah(item.qty * item.harga_jual)}
                      </span>
                      <button
                        type="button"
                        onClick={() => ubahQty(item, -item.qty)}
                        aria-label={`Hapus ${item.nama}`}
                        className="rounded-lg p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
                <span>Total</span>
                <span className="tabular text-brand-700">{formatRupiah(totalBelanja)}</span>
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-700">Metode Pengambilan</span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {([
                      ['ambil_toko', 'Ambil di Toko'],
                      ['antar_lokal', 'Antar Lokal'],
                    ] as const).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setMetodeAmbil(val)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          metodeAmbil === val
                            ? 'border-brand-700 bg-brand-50 text-brand-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {metodeAmbil === 'antar_lokal' && (
                  <label className="block font-semibold text-slate-700">
                    Alamat Pengiriman
                    <input
                      type="text"
                      required
                      value={alamatKirim}
                      onChange={(e) => setAlamatKirim(e.target.value)}
                      placeholder="Jl. lengkap + patokan rumah"
                      className={inputCls}
                    />
                  </label>
                )}

                <div>
                  <span className="font-semibold text-slate-700">Metode Pembayaran</span>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {([
                      ['qris', 'QRIS'],
                      ['transfer', 'Transfer'],
                      ['tunai', 'Tunai'],
                    ] as const).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setMetodeBayar(val)}
                        className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                          metodeBayar === val
                            ? 'border-brand-700 bg-brand-50 text-brand-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block font-semibold text-slate-700">
                  Catatan (opsional)
                  <input
                    type="text"
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    placeholder="Contoh: ambil jam 16.00, minta ice gel"
                    className={inputCls}
                    maxLength={200}
                  />
                </label>
              </div>

              {isPembeli ? (
                <button type="submit" disabled={mengirim} className={`${btnCls} w-full`}>
                  {mengirim ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                  {mengirim ? 'Mengirim Pesanan...' : 'Buat Pesanan Sekarang'}
                </button>
              ) : isPengelola ? (
                <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                  Anda sedang masuk sebagai pengelola (mode pratinjau katalog). Untuk transaksi langsung di toko, gunakan menu{' '}
                  <Link href="/kasir" className="font-semibold underline">Kasir</Link>.
                </p>
              ) : (
                <div className="space-y-2 rounded-xl bg-brand-50 p-3 text-center text-xs text-brand-900">
                  <p className="font-medium">Masuk atau daftar akun pembeli untuk menyelesaikan pesanan ini.</p>
                  <div className="flex justify-center gap-2">
                    <Link href="/login" className={btnGhostCls}>Masuk</Link>
                    <Link href="/daftar" className="rounded-lg bg-brand-700 px-3 py-1.5 font-semibold text-white hover:bg-brand-800">
                      Daftar Pembeli
                    </Link>
                  </div>
                </div>
              )}
            </form>
          )}
        </Card>
      </aside>
    </div>
  )
}
