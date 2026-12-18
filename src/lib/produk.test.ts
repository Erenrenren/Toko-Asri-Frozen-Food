import { describe, expect, it } from 'vitest'
import { pesanGambarUrl } from './produk'

describe('pesanGambarUrl', () => {
  it('menerima kosong, path lokal, dan URL http(s)', () => {
    expect(pesanGambarUrl('')).toBeNull()
    expect(pesanGambarUrl('/produk/nugget-ayam.svg')).toBeNull()
    expect(pesanGambarUrl('https://cdn.example.com/produk/nugget.jpg')).toBeNull()
    expect(pesanGambarUrl('http://localhost:3000/gambar.png')).toBeNull()
  })

  it('menolak skema lain, protocol-relative, spasi, dan URL terlalu panjang', () => {
    expect(pesanGambarUrl('javascript:alert(1)')).toMatch(/diawali/)
    expect(pesanGambarUrl('data:image/png;base64,abc')).toMatch(/diawali/)
    expect(pesanGambarUrl('//cdn.example.com/a.jpg')).toMatch(/diawali/)
    expect(pesanGambarUrl('https://example.com/a b.jpg')).toMatch(/spasi/)
    expect(pesanGambarUrl('/' + 'a'.repeat(500))).toMatch(/500/)
  })
})
