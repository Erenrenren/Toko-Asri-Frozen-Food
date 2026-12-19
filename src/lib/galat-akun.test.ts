import { describe, expect, it } from 'vitest'
import { pesanGalatDaftar, pesanGalatMasuk, pesanGalatProfilPembeli } from './galat-akun'

describe('pesanGalatMasuk', () => {
  it('membedakan email yang belum diverifikasi', () => {
    expect(pesanGalatMasuk({ code: 'email_not_confirmed', message: 'Email not confirmed' })).toMatch(/belum diverifikasi/)
  })
  it('memberi tahu batas percobaan', () => {
    expect(pesanGalatMasuk({ message: 'Request rate limit reached' })).toMatch(/Terlalu banyak/)
  })
  it('selain itu: email atau sandi salah', () => {
    expect(pesanGalatMasuk({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toMatch(/^Email atau kata sandi salah/)
  })
})

describe('pesanGalatDaftar', () => {
  it('email sudah terdaftar', () => {
    expect(pesanGalatDaftar({ code: 'user_already_exists', message: 'User already registered' })).toMatch(/sudah terdaftar/)
  })
  it('sandi lemah dan email tidak valid', () => {
    expect(pesanGalatDaftar({ message: 'Password should be at least 6 characters.' })).toMatch(/terlalu lemah/)
    expect(pesanGalatDaftar({ message: 'Unable to validate email address: invalid format' })).toMatch(/tidak valid/)
  })
})

describe('pesanGalatProfilPembeli', () => {
  it('nomor WhatsApp dipakai akun lain', () => {
    expect(pesanGalatProfilPembeli({ code: '23505', message: 'duplicate key value violates unique constraint "customers_telepon_uq"' })).toMatch(/sudah dipakai/)
  })
  it('meneruskan pesan RPC lain', () => {
    expect(pesanGalatProfilPembeli({ code: 'P0001', message: 'Nama lengkap wajib diisi' })).toBe('Nama lengkap wajib diisi')
  })
})
