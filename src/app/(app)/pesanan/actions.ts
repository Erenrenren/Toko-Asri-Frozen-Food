'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { assertKasirAtauPemilik } from '@/lib/auth'

export async function ubahStatusPesananAction(formData: FormData) {
  await assertKasirAtauPemilik()
  const orderId = String(formData.get('order_id') ?? '').trim()
  const status = String(formData.get('status') ?? '').trim()
  const alasan = String(formData.get('alasan') ?? '').trim()

  if (!orderId || !status) {
    redirect('/pesanan?error=' + encodeURIComponent('Permintaan perubahan status tidak lengkap.'))
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc('ubah_status_pesanan_pembeli', {
    p_order_id: orderId,
    p_status: status,
    p_alasan: alasan || null,
  })

  if (error) {
    redirect('/pesanan?error=' + encodeURIComponent(error.message))
  }

  revalidatePath('/pesanan')
  revalidatePath('/toko')
  revalidatePath('/toko/pesanan')
  revalidatePath('/kasir/riwayat')
  revalidatePath('/gudang/inventori')
  revalidatePath('/analitik')
  revalidatePath('/')

  const pesan =
    status === 'selesai'
      ? 'Pesanan diselesaikan: stok FEFO dipotong, penjualan ERP & poin pelanggan tercatat otomatis.'
      : `Status pesanan berhasil diubah menjadi "${status.replace('_', ' ')}".`
  redirect('/pesanan?ok=' + encodeURIComponent(pesan))
}
