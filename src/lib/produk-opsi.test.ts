import { describe, expect, it } from 'vitest'
import { KATEGORI_PRODUK, SATUAN_PRODUK, kategoriValid, satuanValid } from './produk'

describe('satuanValid', () => {
  it('menerima semua satuan baku', () => {
    for (const s of SATUAN_PRODUK) expect(satuanValid(s)).toBe(true)
  })
  it('menolak variasi tulisan dan nilai kosong', () => {
    for (const s of ['Pcs', 'PCS', 'pc', 'kilo', '', ' pack']) expect(satuanValid(s)).toBe(false)
  })
})

describe('kategoriValid', () => {
  it('menerima semua kategori baku', () => {
    for (const k of KATEGORI_PRODUK) expect(kategoriValid(k)).toBe(true)
  })
  it('menolak kategori di luar daftar', () => {
    for (const k of ['seafood', 'Minuman', '']) expect(kategoriValid(k)).toBe(false)
  })
})
