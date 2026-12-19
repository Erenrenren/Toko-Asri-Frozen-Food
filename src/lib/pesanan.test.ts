import { describe, expect, it, test } from 'vitest'
import {
  bolehTransisiPesanan,
  kodeAmbil,
  slotDariCatatan,
  susunCatatanPesanan,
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

describe('slot waktu di catatan pesanan', () => {
  it('menaruh slot di awal catatan', () => {
    expect(susunCatatanPesanan('15.00–18.00', '  minta ice gel ')).toBe('[Slot 15.00–18.00] minta ice gel')
  })
  it('mengabaikan slot yang tidak ada di daftar', () => {
    expect(susunCatatanPesanan('jam 3', 'halo')).toBe('halo')
    expect(susunCatatanPesanan(undefined, '')).toBe('')
  })
  it('memotong catatan sampai 200 karakter', () => {
    expect(susunCatatanPesanan('09.00–12.00', 'x'.repeat(300))).toHaveLength(200)
  })
  it('membaca slot kembali dari catatan', () => {
    expect(slotDariCatatan('[Slot 15.00–18.00] minta ice gel')).toEqual({ slot: '15.00–18.00', sisa: 'minta ice gel' })
    expect(slotDariCatatan('tanpa slot')).toEqual({ sisa: 'tanpa slot' })
    expect(slotDariCatatan(null)).toEqual({ sisa: '' })
  })
})

describe('kodeAmbil', () => {
  it('menggabungkan nomor 4 digit dan potongan ID', () => {
    expect(kodeAmbil(27, '9f3c2b10-aaaa-bbbb')).toBe('ASR-0027-9F3C')
    expect(kodeAmbil(12345, 'ab-cd-ef')).toBe('ASR-12345-ABCD')
  })
})
