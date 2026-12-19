import Link from 'next/link'
import { Snowflake } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getSessionProfile } from '@/lib/auth'
import { Banner } from '@/components/ui'
import { KatalogTokoClient } from './katalog-client'
import { ambilKatalog } from './data'

export default async function TokoKatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  const { ok, error } = await searchParams
  const [supabase, profil] = await Promise.all([createClient(), getSessionProfile()])

  const { produk, error: rpcErr } = await ambilKatalog(supabase)

  const galat =
    error ??
    (rpcErr
      ? rpcErr.message.includes('katalog_toko')
        ? 'Skema katalog pembeli belum diterapkan di database Supabase. Jalankan migrasi supabase/migrations/20261216000100_pembeli_dan_pesanan.sql dan 20261218000100_gambar_produk.sql.'
        : rpcErr.message
      : undefined)

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-[1.25rem] bg-gradient-to-br from-navy-800 to-navy-600 p-5 text-white shadow-card sm:p-7">
        <div aria-hidden className="absolute -right-10 -top-12 size-44 rounded-full bg-sky-300/10 sm:size-64" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-sky-200">
              <Snowflake aria-hidden className="size-3.5" /> {profil?.peran === 'pembeli' ? `Halo, ${profil.nama.split(' ')[0]}` : 'Toko Asri Frozen Food'}
            </p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Mau stok frozen apa hari ini?</h1>
            <p className="mt-1.5 text-sm text-sky-100">Stok di katalog adalah stok siap jual di toko. Pesan online, ambil di toko atau diantar.</p>
          </div>
          {profil && profil.peran !== 'pembeli' && (
            <Link href="/pesanan" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-navy-800 hover:bg-sky-50">
              Kelola pesanan masuk
            </Link>
          )}
        </div>
      </section>

      <Banner ok={ok} error={galat} />

      <KatalogTokoClient produk={produk} />
    </div>
  )
}
