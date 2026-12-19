import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getSessionProfile } from '@/lib/auth'
import { Banner } from '@/components/ui'
import { alamatPembeli, ambilKatalog } from '../data'
import { CheckoutClient } from './checkout-client'

export default async function KeranjangPage() {
  const [supabase, profil] = await Promise.all([createClient(), getSessionProfile()])
  const { produk, error } = await ambilKatalog(supabase)
  const isPembeli = profil?.peran === 'pembeli'
  const alamat = isPembeli && profil ? await alamatPembeli(supabase, profil.userId) : ''

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/toko" aria-label="Kembali ke katalog" className="grid size-11 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50">
          <ArrowLeft aria-hidden className="size-5" />
        </Link>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-700">Langkah 1 dari 2</p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Checkout</h1>
        </div>
      </div>
      {profil && !isPembeli && (
        <Banner error="Anda masuk sebagai pengelola. Untuk transaksi langsung di toko, gunakan menu Kasir." />
      )}
      <Banner error={error?.message} />
      <CheckoutClient produk={produk} isPembeli={isPembeli} alamatAwal={alamat} />
    </div>
  )
}
