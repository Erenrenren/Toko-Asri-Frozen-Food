'use client'
import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { KUNCI_KERANJANG, bacaKeranjang, simpanKeranjang, ubahJumlah, type Keranjang } from '@/lib/keranjang'

function langganan(ubah: () => void) {
  const saatStorage = (e: StorageEvent) => { if (e.key === KUNCI_KERANJANG) ubah() }
  window.addEventListener('asri-keranjang', ubah)
  window.addEventListener('storage', saatStorage)
  return () => {
    window.removeEventListener('asri-keranjang', ubah)
    window.removeEventListener('storage', saatStorage)
  }
}

function ambilTeks() {
  try {
    return window.localStorage.getItem(KUNCI_KERANJANG) ?? ''
  } catch {
    return ''
  }
}

// Keranjang bersama untuk katalog, detail produk, dan checkout; tersinkron antar-tab.
export function useKeranjang() {
  const teks = useSyncExternalStore(langganan, ambilTeks, () => '')
  // `teks` menjadi kunci memo agar objek keranjang hanya berubah bila isinya berubah.
  const keranjang = useMemo<Keranjang>(() => (teks ? bacaKeranjang() : {}), [teks])
  const ubah = useCallback((id: string, delta: number, stok: number) => {
    simpanKeranjang(ubahJumlah(bacaKeranjang(), id, delta, stok))
  }, [])
  const kosongkan = useCallback(() => simpanKeranjang({}), [])
  return { keranjang, ubah, kosongkan }
}
