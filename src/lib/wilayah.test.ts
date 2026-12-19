import { describe, expect, it } from 'vitest'
import { KECAMATAN, WILAYAH_SEMARANG, susunAlamat, wilayahValid } from './wilayah'

describe('daftar wilayah Kota Semarang', () => {
  it('berisi 16 kecamatan dan 177 kelurahan', () => {
    expect(KECAMATAN).toHaveLength(16)
    expect(Object.values(WILAYAH_SEMARANG).reduce((n, k) => n + k.length, 0)).toBe(177)
  })
  it('tidak ada kelurahan ganda dalam satu kecamatan', () => {
    for (const k of Object.values(WILAYAH_SEMARANG)) expect(new Set(k).size).toBe(k.length)
  })
})

describe('wilayahValid', () => {
  it('menerima pasangan kecamatan-kelurahan yang benar', () => {
    expect(wilayahValid('Tembalang', 'Bulusan')).toBe(true)
  })
  it('menolak kelurahan dari kecamatan lain atau nama asal ketik', () => {
    expect(wilayahValid('Tembalang', 'Ngesrep')).toBe(false)
    expect(wilayahValid('tembalang', 'Bulusan')).toBe(false)
    expect(wilayahValid('Jakarta', 'Bulusan')).toBe(false)
  })
})

describe('susunAlamat', () => {
  it('menggabungkan jalan dan wilayah dalam format baku', () => {
    expect(susunAlamat('  Jl. Mulawarman   Raya 12 ', 'Bulusan', 'Tembalang')).toBe('Jl. Mulawarman Raya 12, Kel. Bulusan, Kec. Tembalang, Kota Semarang')
  })
  it('tetap rapi tanpa nama jalan', () => {
    expect(susunAlamat('', 'Bulusan', 'Tembalang')).toBe('Kel. Bulusan, Kec. Tembalang, Kota Semarang')
  })
})
