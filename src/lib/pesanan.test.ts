import { describe, expect, test } from 'vitest'
import {
  bolehTransisiPesanan,
  hitungTotalKeranjang,
  validasiPesananPembeli,
} from './pesanan'

describe('aturan pesanan pembeli (single-store)', () => {
  test('transisi status mengikuti alur operasional yang sah', () => {
    expect(bolehTransisiPesanan('menunggu', 'diproses')).toBe(true)
    expect(bolehTransisiPesanan('menunggu', 'dibatalkan')).toBe(true)
    expect(bolehTransisiPesanan('menunggu', 'selesai')).toBe(false)
    expect(bolehTransisiPesanan('diproses', 'siap_diambil')).toBe(true)
    expect(bolehTransisiPesanan('diproses', 'selesai')).toBe(true)
    expect(bolehTransisiPesanan('siap_diambil', 'selesai')).toBe(true)
    expect(bolehTransisiPesanan('selesai', 'dibatalkan')).toBe(false)
    expect(bolehTransisiPesanan('dibatalkan', 'diproses')).toBe(false)
  })

  test('hitungTotalKeranjang menjumlahkan harga × qty secara akurat', () => {
    expect(
      hitungTotalKeranjang([
        { harga_jual: 36000, qty: 2 },
        { harga_jual: 58000, qty: 1 },
      ]),
    ).toBe(130000)
  })

  test('validasiPesananPembeli menolak keranjang kosong, stok berlebih, dan antar lokal tanpa alamat', () => {
    expect(
      validasiPesananPembeli({ items: [], metodeBayar: 'qris', metodeAmbil: 'ambil_toko' }),
    ).toContain('kosong')

    expect(
      validasiPesananPembeli({
        items: [{ product_id: 'p1', qty: 5, stok_tersedia: 3, nama: 'Nugget' }],
        metodeBayar: 'qris',
        metodeAmbil: 'ambil_toko',
      }),
    ).toContain('tidak cukup')

    expect(
      validasiPesananPembeli({
        items: [{ product_id: 'p1', qty: 2, stok_tersedia: 5, nama: 'Nugget' }],
        metodeBayar: 'transfer',
        metodeAmbil: 'antar_lokal',
        alamatKirim: '   ',
      }),
    ).toContain('Alamat')

    expect(
      validasiPesananPembeli({
        items: [{ product_id: 'p1', qty: 2, stok_tersedia: 5, nama: 'Nugget' }],
        metodeBayar: 'qris',
        metodeAmbil: 'antar_lokal',
        alamatKirim: 'Jl. Melati No. 5',
      }),
    ).toBeNull()
  })
})
