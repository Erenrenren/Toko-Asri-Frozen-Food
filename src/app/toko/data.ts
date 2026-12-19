import type { SupabaseClient } from '@supabase/supabase-js'
import type { ProdukKatalog } from './katalog-client'

// Katalog dari RPC katalog_toko(), dipakai bersama halaman katalog, detail, dan keranjang.
export async function ambilKatalog(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc('katalog_toko')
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
  return { produk, error }
}

export type AkunPembeli = {
  nama: string; telepon: string | null; alamat: string | null; poin: number; tier: string
  total_belanja: number; jumlah_transaksi: number
}

// Data pelanggan milik pembeli yang sedang masuk, lewat RPC akun_pembeli() (migration 20261219000200).
// RLS customers tidak mengizinkan pembeli membaca tabel langsung. Null bila RPC belum tersedia atau belum ada data.
export async function akunPembeli(supabase: SupabaseClient): Promise<AkunPembeli | null> {
  const { data, error } = await supabase.rpc('akun_pembeli')
  const r = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined
  if (error || !r) return null
  return {
    nama: String(r.nama ?? ''),
    telepon: r.telepon ? String(r.telepon) : null,
    alamat: r.alamat ? String(r.alamat) : null,
    poin: Number(r.poin ?? 0),
    tier: String(r.tier ?? 'reguler'),
    total_belanja: Number(r.total_belanja ?? 0),
    jumlah_transaksi: Number(r.jumlah_transaksi ?? 0),
  }
}
