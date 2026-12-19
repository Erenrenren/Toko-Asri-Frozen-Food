'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Banknote, CheckCircle2, Clock, Landmark, Loader2, Minus, Plus, QrCode, ShoppingBag, Store, Trash2, Truck } from 'lucide-react'
import { Banner, Card, EmptyState, btnCls, btnGhostCls, inputCls } from '@/components/ui'
import { formatRupiah } from '@/lib/format'
import { sesuaikanStok, simpanKeranjang } from '@/lib/keranjang'
import {
  SLOT_WAKTU,
  hitungTotalKeranjang,
  susunCatatanPesanan,
  type ItemKeranjangPembeli,
  type MetodeAmbil,
  type MetodeBayar,
} from '@/lib/pesanan'
import { buatPesananPembeliAction } from '../actions'
import type { ProdukKatalog } from '../katalog-client'
import { useKeranjang } from '../use-keranjang'

const PILIHAN_AMBIL = [
  { nilai: 'ambil_toko', judul: 'Ambil di toko', teks: 'Siap dalam ± 30 menit, gratis', ikon: Store },
  { nilai: 'antar_lokal', judul: 'Antar lokal', teks: 'Kurir toko, dalam kota Semarang', ikon: Truck },
] as const

const PILIHAN_BAYAR = [
  { nilai: 'qris', judul: 'QRIS', teks: 'Bayar dengan e-wallet atau m-banking', ikon: QrCode },
  { nilai: 'transfer', judul: 'Transfer bank', teks: 'Konfirmasi manual oleh staf', ikon: Landmark },
  { nilai: 'tunai', judul: 'Tunai', teks: 'Bayar saat ambil atau saat kurir tiba', ikon: Banknote },
] as const

// Kartu pilihan berbentuk radio: seluruh kartu bisa diklik, minimal 56px, status terpilih ditandai ikon centang + warna.
function KartuPilihan({
  nama, nilai, terpilih, onPilih, judul, teks, ikon: Ikon,
}: {
  nama: string; nilai: string; terpilih: boolean; onPilih: () => void; judul: string; teks: string
  ikon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
}) {
  return (
    <label
      className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-[1.5px] p-3.5 transition focus-within:shadow-glow ${
        terpilih ? 'border-brand-700 bg-brand-50' : 'border-slate-200 bg-white hover:border-brand-300'
      }`}
    >
      <input type="radio" name={nama} value={nilai} checked={terpilih} onChange={onPilih} className="sr-only" />
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${terpilih ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
        <Ikon aria-hidden className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-slate-900">{judul}</span>
        <span className="block text-xs text-slate-600">{teks}</span>
      </span>
      {terpilih && <CheckCircle2 aria-hidden className="size-5 shrink-0 text-brand-700" />}
    </label>
  )
}

export function CheckoutClient({
  produk, isPembeli, alamatAwal,
}: {
  produk: ProdukKatalog[]; isPembeli: boolean; alamatAwal: string
}) {
  const router = useRouter()
  const { keranjang, ubah } = useKeranjang()
  const [metodeAmbil, setMetodeAmbil] = useState<MetodeAmbil>('ambil_toko')
  const [metodeBayar, setMetodeBayar] = useState<MetodeBayar>('qris')
  const [slot, setSlot] = useState<string>(SLOT_WAKTU[0])
  const [alamatKirim, setAlamatKirim] = useState(alamatAwal)
  const [catatan, setCatatan] = useState('')
  const [mengirim, setMengirim] = useState(false)
  const [galat, setGalat] = useState<string | undefined>()

  const stok = useMemo(() => Object.fromEntries(produk.map((p) => [p.product_id, p.stok_tersedia])), [produk])

  // Stok bisa berubah sejak produk ditaruh di keranjang: sesuaikan sekali saat data stok terbaru tiba.
  useEffect(() => {
    const disesuaikan = sesuaikanStok(keranjang, stok)
    if (JSON.stringify(disesuaikan) !== JSON.stringify(keranjang)) simpanKeranjang(disesuaikan)
  }, [keranjang, stok])

  const item: ItemKeranjangPembeli[] = useMemo(
    () => produk.filter((p) => (keranjang[p.product_id] ?? 0) > 0).map((p) => ({ ...p, qty: keranjang[p.product_id] })),
    [produk, keranjang],
  )
  const total = hitungTotalKeranjang(item)

  async function kirim(e: React.FormEvent) {
    e.preventDefault()
    if (!isPembeli || item.length === 0 || mengirim) return
    setMengirim(true)
    setGalat(undefined)
    const res = await buatPesananPembeliAction({
      items: item.map((x) => ({ product_id: x.product_id, qty: x.qty, stok_tersedia: x.stok_tersedia, nama: x.nama })),
      metodeBayar,
      metodeAmbil,
      alamatKirim: metodeAmbil === 'antar_lokal' ? alamatKirim : undefined,
      catatan: susunCatatanPesanan(slot, catatan),
    })
    setMengirim(false)
    if (!res.ok) {
      setGalat(res.error)
      return
    }
    simpanKeranjang({})
    router.push(metodeBayar === 'tunai' ? '/toko/pesanan?ok=' + encodeURIComponent('Pesanan dibuat dan menunggu konfirmasi toko.') : `/toko/pesanan/${res.orderId}/bayar`)
  }

  if (item.length === 0) {
    return (
      <Card>
        <EmptyState
          judul="Keranjang masih kosong"
          teks="Pilih produk frozen food dari katalog untuk mulai memesan."
          ikon={<ShoppingBag className="size-6" />}
        >
          <Link href="/toko" className={`${btnCls} mt-2`}>Lihat katalog</Link>
        </EmptyState>
      </Card>
    )
  }

  return (
    <form onSubmit={kirim} className="grid gap-5 pb-28 lg:grid-cols-[1fr_360px] lg:items-start lg:pb-0">
      <div className="space-y-5">
        <Card className="space-y-1">
          <h2 className="mb-2 text-base font-bold text-slate-900">Isi keranjang</h2>
          <ul className="divide-y divide-slate-100">
            {item.map((x) => (
              <li key={x.product_id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{x.nama}</p>
                  <p className="tabular text-xs text-slate-600">{formatRupiah(x.harga_jual)} / {x.satuan}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1 rounded-xl bg-brand-50 p-1">
                  <button type="button" onClick={() => ubah(x.product_id, -1, x.stok_tersedia)} aria-label={x.qty === 1 ? `Hapus ${x.nama}` : `Kurangi ${x.nama}`} className="grid size-11 place-items-center rounded-xl bg-white text-slate-700 shadow-xs hover:bg-slate-50">
                    {x.qty === 1 ? <Trash2 aria-hidden className="size-4 text-red-700" /> : <Minus aria-hidden className="size-4" />}
                  </button>
                  <span aria-live="polite" className="tabular w-9 text-center text-sm font-bold text-brand-900">{x.qty}</span>
                  <button type="button" onClick={() => ubah(x.product_id, 1, x.stok_tersedia)} disabled={x.qty >= x.stok_tersedia} aria-label={`Tambah ${x.nama}`} className="grid size-11 place-items-center rounded-xl bg-brand-700 text-white shadow-xs hover:bg-brand-800 disabled:opacity-40">
                    <Plus aria-hidden className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <fieldset className="space-y-2.5">
            <legend className="mb-2.5 text-base font-bold text-slate-900">Cara terima pesanan</legend>
            {PILIHAN_AMBIL.map((p) => (
              <KartuPilihan key={p.nilai} nama="metode_ambil" nilai={p.nilai} terpilih={metodeAmbil === p.nilai} onPilih={() => setMetodeAmbil(p.nilai)} judul={p.judul} teks={p.teks} ikon={p.ikon} />
            ))}
          </fieldset>
          {metodeAmbil === 'antar_lokal' && (
            <label className="mt-4 block text-sm font-semibold text-slate-700">
              Alamat pengiriman
              <input type="text" required value={alamatKirim} onChange={(e) => setAlamatKirim(e.target.value)} placeholder="Jl. lengkap, kelurahan, patokan rumah" className={inputCls} />
            </label>
          )}
          <fieldset className="mt-5">
            <legend className="flex items-center gap-1.5 text-sm font-semibold text-slate-700"><Clock aria-hidden className="size-4 text-brand-700" /> Slot waktu {metodeAmbil === 'ambil_toko' ? 'ambil' : 'antar'}</legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SLOT_WAKTU.map((s) => (
                <label key={s} className={`grid min-h-11 cursor-pointer place-items-center rounded-xl border-[1.5px] px-2 text-sm font-semibold tabular transition focus-within:shadow-glow ${slot === s ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300'}`}>
                  <input type="radio" name="slot" value={s} checked={slot === s} onChange={() => setSlot(s)} className="sr-only" />
                  {s}
                </label>
              ))}
            </div>
          </fieldset>
        </Card>

        <Card>
          <fieldset className="space-y-2.5">
            <legend className="mb-2.5 text-base font-bold text-slate-900">Metode pembayaran</legend>
            {PILIHAN_BAYAR.map((p) => (
              <KartuPilihan key={p.nilai} nama="metode_bayar" nilai={p.nilai} terpilih={metodeBayar === p.nilai} onPilih={() => setMetodeBayar(p.nilai)} judul={p.judul} teks={p.teks} ikon={p.ikon} />
            ))}
          </fieldset>
          <label className="mt-4 block text-sm font-semibold text-slate-700">
            Catatan untuk toko (opsional)
            <input type="text" value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={170} placeholder="Contoh: minta ice gel tambahan" className={inputCls} />
          </label>
        </Card>
      </div>

      <aside className="lg:sticky lg:top-20">
        <Card className="space-y-3 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:rounded-b-none max-lg:border-x-0 max-lg:pb-[calc(1rem+env(safe-area-inset-bottom))] max-lg:shadow-float">
          {galat && <Banner error={galat} />}
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-600">Total ({item.reduce((a, x) => a + x.qty, 0)} item)</span>
            <span className="tabular text-xl font-extrabold text-slate-900">{formatRupiah(total)}</span>
          </div>
          {isPembeli ? (
            <button type="submit" disabled={mengirim} className={`${btnCls} w-full`}>
              {mengirim ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <CheckCircle2 aria-hidden className="size-4" />}
              {mengirim ? 'Mengirim pesanan…' : metodeBayar === 'tunai' ? 'Buat pesanan' : 'Lanjut ke pembayaran'}
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link href="/login" className={btnGhostCls}>Masuk</Link>
              <Link href="/daftar" className={btnCls}>Daftar</Link>
            </div>
          )}
        </Card>
      </aside>
    </form>
  )
}
