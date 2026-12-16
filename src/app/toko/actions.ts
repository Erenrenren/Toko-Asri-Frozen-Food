'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionProfile } from '@/lib/auth'
import { validasiPesananPembeli } from '@/lib/pesanan'

export async function buatPesananPembeliAction(input: {
  items: { product_id: string; qty: number; stok_tersedia?: number; nama?: string }[]
  metodeBayar: string
  metodeAmbil: string
  alamatKirim?: string
  catatan?: string
}): Promise<{ ok: true; orderId: string } | { ok: false; error: string }> {
  const profil = await getSessionProfile()
  if (!profil || profil.peran !== 'pembeli') {
    return { ok: false, error: 'Silakan masuk menggunakan akun pembeli untuk membuat pesanan.' }
  }

  const errValidasi = validasiPesananPembeli(input)
  if (errValidasi) return { ok: false, error: errValidasi }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('buat_pesanan_pembeli', {
    p_items: input.items.map((x) => ({ product_id: x.product_id, qty: x.qty })),
    p_metode_bayar: input.metodeBayar,
    p_metode_ambil: input.metodeAmbil,
    p_alamat_kirim: input.alamatKirim?.trim() || null,
    p_catatan: input.catatan?.trim() || null,
  })

  if (error) {
    return { ok: false, error: error.message }
  }

  revalidatePath('/toko')
  revalidatePath('/toko/pesanan')
  revalidatePath('/pesanan')
  return { ok: true, orderId: String(data) }
}

export async function batalPesananPembeliAction(formData: FormData) {
  const orderId = String(formData.get('order_id') ?? '').trim()
  if (!orderId) redirect('/toko/pesanan?error=' + encodeURIComponent('ID pesanan tidak valid'))

  const profil = await getSessionProfile()
  if (!profil || profil.peran !== 'pembeli') redirect('/login')

  const supabase = await createClient()
  const { error } = await supabase.rpc('batal_pesanan_pembeli', {
    p_order_id: orderId,
    p_alasan: 'Dibatalkan oleh pembeli',
  })

  if (error) {
    redirect('/toko/pesanan?error=' + encodeURIComponent(error.message))
  }

  revalidatePath('/toko')
  revalidatePath('/toko/pesanan')
  revalidatePath('/pesanan')
  redirect('/toko/pesanan?ok=' + encodeURIComponent('Pesanan berhasil dibatalkan.'))
}
