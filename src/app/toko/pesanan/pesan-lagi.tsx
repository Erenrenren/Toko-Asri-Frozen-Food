'use client'
import { useRouter } from 'next/navigation'
import { RotateCcw } from 'lucide-react'
import { btnSoftCls } from '@/components/ui'
import { bacaKeranjang, simpanKeranjang } from '@/lib/keranjang'

// Menaruh ulang produk pesanan lama ke keranjang; jumlah disesuaikan ke stok di halaman checkout.
export function PesanLagi({ item }: { item: { product_id: string; qty: number }[] }) {
  const router = useRouter()
  return (
    <button
      type="button"
      className={btnSoftCls}
      onClick={() => {
        const k = bacaKeranjang()
        for (const it of item) k[it.product_id] = (k[it.product_id] ?? 0) + it.qty
        simpanKeranjang(k)
        router.push('/toko/keranjang')
      }}
    >
      <RotateCcw aria-hidden className="size-4" /> Pesan lagi
    </button>
  )
}
