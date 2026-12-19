import Link from 'next/link'
import { ClipboardList, Snowflake } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getSessionProfile } from '@/lib/auth'
import { Banner, PageHeader, btnGhostCls } from '@/components/ui'
import { KatalogTokoClient, type ProdukKatalog } from './katalog-client'

export default async function TokoKatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  const { ok, error } = await searchParams
  const [supabase, profil] = await Promise.all([createClient(), getSessionProfile()])

  const { data, error: rpcErr } = await supabase.rpc('katalog_toko')

  const produk: ProdukKatalog[] = ((data as Array<Record<string, unknown>> | null) ?? []).map((row) => ({
    product_id: String(row.product_id),
    sku: String(row.sku),
    nama: String(row.nama),
    satuan: String(row.satuan),
    harga_jual: Number(row.harga_jual ?? 0),
    stok_tersedia: Number(row.stok_tersedia ?? 0),
    gambar_url: row.gambar_url ? String(row.gambar_url) : null,
    // Kolom kategori datang dari migration 20261219000100; sebelum diterapkan nilainya null.
    kategori: row.kategori ? String(row.kategori) : null,
  }))

  let alamatAwal = ''
  if (profil?.peran === 'pembeli') {
    const { data: cust } = await supabase
      .from('customers')
      .select('alamat')
      .eq('user_id', profil.userId)
      .maybeSingle()
    alamatAwal = cust?.alamat ?? ''
  }

  const galat =
    error ??
    (rpcErr
      ? rpcErr.message.includes('katalog_toko')
        ? 'Skema katalog pembeli belum diterapkan di database Supabase. Jalankan migrasi supabase/migrations/20261216000100_pembeli_dan_pesanan.sql dan 20261218000100_gambar_produk.sql.'
        : rpcErr.message
      : undefined)

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-gradient-to-br from-ink-900 via-ink-900 to-brand-900 p-6 text-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-brand-200">
              <Snowflake className="size-3.5" /> Toko Asri Frozen Food
            </p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Katalog Frozen Food &amp; Pemesanan Online
            </h1>
            <p className="mt-1.5 text-sm text-slate-300">
              Cek stok aktual siap jual, pesan langsung dari toko kami, dan pantau status pesanan Anda secara real-time.
            </p>
          </div>
          {profil?.peran === 'pembeli' && (
            <Link
              href="/toko/pesanan"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-900 shadow-sm transition hover:bg-brand-50"
            >
              <ClipboardList className="size-4 text-brand-700" /> Lihat Pesanan Saya
            </Link>
          )}
        </div>
      </div>

      <PageHeader title="Katalog Produk Tersedia" subtitle="Harga dan stok diperbarui langsung dari sistem inventori toko.">
        {profil && profil.peran !== 'pembeli' && (
          <Link href="/pesanan" className={btnGhostCls}>
            Kelola Pesanan Masuk
          </Link>
        )}
      </PageHeader>

      <Banner ok={ok} error={galat} />

      <KatalogTokoClient
        produk={produk}
        isPembeli={profil?.peran === 'pembeli'}
        isPengelola={Boolean(profil && profil.peran !== 'pembeli')}
        alamatAwal={alamatAwal}
      />
    </div>
  )
}
