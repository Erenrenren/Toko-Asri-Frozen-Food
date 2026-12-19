import { describe, expect, it } from 'vitest'
import { bersihkanKeranjang, sesuaikanStok, ubahJumlah, urai } from './keranjang'

describe('urai & bersihkanKeranjang', () => {
  it('membaca JSON keranjang yang valid', () => {
    expect(urai('{"a":2,"b":1}')).toEqual({ a: 2, b: 1 })
  })
  it('mengabaikan isi rusak atau bukan objek', () => {
    expect(urai('bukan json')).toEqual({})
    expect(urai(null)).toEqual({})
    expect(bersihkanKeranjang([1, 2])).toEqual({})
  })
  it('membuang qty nol, negatif, pecahan, dan teks; membatasi 999', () => {
    expect(bersihkanKeranjang({ a: 0, b: -3, c: 2.7, d: '4', e: 5000 })).toEqual({ c: 2, e: 999 })
  })
})

describe('sesuaikanStok', () => {
  it('memotong qty ke stok terbaru dan membuang produk yang habis atau hilang', () => {
    expect(sesuaikanStok({ a: 5, b: 2, c: 1 }, { a: 3, b: 0 })).toEqual({ a: 3 })
  })
})

describe('ubahJumlah', () => {
  it('menambah sampai batas stok', () => {
    expect(ubahJumlah({ a: 2 }, 'a', 1, 3)).toEqual({ a: 3 })
    expect(ubahJumlah({ a: 3 }, 'a', 1, 3)).toEqual({ a: 3 })
  })
  it('menghapus produk saat qty menjadi nol', () => {
    expect(ubahJumlah({ a: 1, b: 1 }, 'a', -1, 9)).toEqual({ b: 1 })
  })
})
