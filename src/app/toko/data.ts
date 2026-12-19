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

export async function alamatPembeli(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from('customers').select('alamat').eq('user_id', userId).maybeSingle()
  return (data?.alamat as string | null) ?? ''
}
