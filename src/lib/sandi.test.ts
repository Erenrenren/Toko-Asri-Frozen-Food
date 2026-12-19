import { describe, expect, it } from 'vitest'
import { nilaiSandi } from './sandi'

describe('nilaiSandi', () => {
  it('menolak sandi di bawah 6 karakter', () => {
    expect(nilaiSandi('abc').skor).toBe(0)
    expect(nilaiSandi('abc').saran).toMatch(/6 karakter/)
  })
  it('sandi umum atau berulang dianggap lemah', () => {
    expect(nilaiSandi('12345678').skor).toBe(1)
    expect(nilaiSandi('aaaaaaaaaaaa').skor).toBe(1)
    expect(nilaiSandi('Password123!').skor).toBe(1)
  })
  it('naik seiring panjang dan variasi karakter', () => {
    expect(nilaiSandi('kopiasri').skor).toBe(1)
    expect(nilaiSandi('kopiasri7').skor).toBe(1)
    expect(nilaiSandi('KopiAsri7').skor).toBe(2)
    expect(nilaiSandi('KopiAsri2026').skor).toBe(3)
    expect(nilaiSandi('KopiAsri#2026').skor).toBe(4)
  })
  it('memberi saran hanya bila belum kuat', () => {
    expect(nilaiSandi('KopiAsri#2026').saran).toBeUndefined()
    expect(nilaiSandi('KopiAsri7').saran).toBeDefined()
  })
})
