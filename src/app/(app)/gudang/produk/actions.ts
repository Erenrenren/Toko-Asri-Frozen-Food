'use server'
import { revalidatePath } from 'next/cache'
import { assertGudang } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { kembali, num, pesanGalat, str } from '@/lib/form'
import { kategoriValid, pesanGambarUrl, satuanValid } from '@/lib/produk'

const PATH = '/gudang/produk'

function kolomBelumAda(e: { code?: string; message?: string }, kolom: string): boolean {
  return (e.code === '42703' || e.code === 'PGRST204') && (e.message ?? '').includes(kolom)
}

export async function simpanProduk(fd: FormData) {
  await assertGudang()
  const id = str(fd, 'id')
  const sku = str(fd, 'sku')
  const nama = str(fd, 'nama')
  const hargaBeli = num(fd, 'harga_beli')
  const hargaJual = num(fd, 'harga_jual')
  const minStock = num(fd, 'min_stock')
  const reorderQty = num(fd, 'reorder_qty')
  const gambarUrl = str(fd, 'gambar_url')
  if (!sku || !nama) kembali(PATH, { error: 'SKU dan nama produk wajib diisi' })
  if (!(hargaBeli >= 0) || !(hargaJual >= 0)) kembali(PATH, { error: 'Harga beli dan harga jual harus berupa angka ≥ 0' })
  if (!Number.isInteger(minStock) || minStock < 0) kembali(PATH, { error: 'Stok minimum harus bilangan bulat ≥ 0' })
  if (!Number.isInteger(reorderQty) || reorderQty < 1) kembali(PATH, { error: 'Jumlah pesan ulang harus bilangan bulat ≥ 1' })
  const satuan = str(fd, 'satuan') || 'pcs'
  const kategori = str(fd, 'kategori') || 'Olahan siap saji'
  if (!satuanValid(satuan)) kembali(PATH, { error: 'Pilih satuan dari daftar (pcs, pack, kg, gram, box, liter)' })
  if (!kategoriValid(kategori)) kembali(PATH, { error: 'Pilih kategori produk dari daftar' })
  const galatGambar = pesanGambarUrl(gambarUrl)
  if (galatGambar) kembali(PATH, { error: galatGambar })
  const data = {
    sku, nama, satuan, kategori, supplier_id: str(fd, 'supplier_id') || null,
    harga_beli: hargaBeli, harga_jual: hargaJual, min_stock: minStock, reorder_qty: reorderQty,
    gambar_url: gambarUrl || null,
  }
  const supabase = await createClient()
  const simpan = (isi: Record<string, unknown>) =>
    id ? supabase.from('products').update(isi).eq('id', id) : supabase.from('products').insert(isi)
  let { error } = await simpan(data)
  // Sebelum migration 20261219000100 dijalankan, kolom kategori belum ada: simpan tanpa kategori agar form tetap berfungsi.
  if (error && kolomBelumAda(error, 'kategori')) {
    const { kategori: _abaikan, ...tanpaKategori } = data
    void _abaikan
    ;({ error } = await simpan(tanpaKategori))
  }
  if (error) kembali(PATH, { error: error.code === '23505' ? 'SKU sudah digunakan produk lain' : pesanGalat(error) })
  revalidatePath(PATH)
  kembali(PATH, { ok: 'Produk disimpan' })
}

export async function ubahAktifProduk(fd: FormData) {
  await assertGudang()
  const supabase = await createClient()
  const { error } = await supabase.from('products').update({ aktif: str(fd, 'aktif') === 'true' }).eq('id', str(fd, 'id'))
  if (error) kembali(PATH, { error: pesanGalat(error) })
  revalidatePath(PATH)
  kembali(PATH, { ok: 'Status produk diubah' })
}
