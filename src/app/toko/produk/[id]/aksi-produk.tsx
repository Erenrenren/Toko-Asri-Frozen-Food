'use client'
import Link from 'next/link'
import { Minus, Plus, ShoppingCart } from 'lucide-react'
import { btnCls, btnGhostCls } from '@/components/ui'
import { formatRupiah } from '@/lib/format'
import { useKeranjang } from '../../use-keranjang'

export function AksiProduk({ id, nama, satuan, harga, stok }: { id: string; nama: string; satuan: string; harga: number; stok: number }) {
  const { keranjang, ubah } = useKeranjang()
  const qty = keranjang[id] ?? 0
  if (stok <= 0) return <button type="button" disabled className={`${btnGhostCls} w-full`}>Sedang habis</button>
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-slate-700">Jumlah</span>
        <div className="flex items-center gap-1 rounded-xl bg-brand-50 p-1">
          <button type="button" onClick={() => ubah(id, -1, stok)} disabled={qty === 0} aria-label={`Kurangi ${nama}`} className="grid size-11 place-items-center rounded-xl bg-white text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-40">
            <Minus aria-hidden className="size-4" />
          </button>
          <span aria-live="polite" className="tabular w-16 text-center text-sm font-bold text-brand-900">{qty} {satuan}</span>
          <button type="button" onClick={() => ubah(id, 1, stok)} disabled={qty >= stok} aria-label={`Tambah ${nama}`} className="grid size-11 place-items-center rounded-xl bg-brand-700 text-white shadow-xs hover:bg-brand-800 disabled:opacity-40">
            <Plus aria-hidden className="size-4" />
          </button>
        </div>
      </div>
      {qty > 0 ? (
        <Link href="/toko/keranjang" className={`${btnCls} w-full`}>
          <ShoppingCart aria-hidden className="size-4" /> Ke keranjang · {formatRupiah(qty * harga)}
        </Link>
      ) : (
        <button type="button" onClick={() => ubah(id, 1, stok)} className={`${btnCls} w-full`}>
          <Plus aria-hidden className="size-4" /> Tambah ke keranjang
        </button>
      )}
    </div>
  )
}
