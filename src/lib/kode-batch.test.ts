import { describe, expect, it } from 'vitest'
import { kodeBatchBerikutnya, kodeBatchValid, tanggalWib } from './kode-batch'

describe('tanggalWib', () => {
  it('memakai tanggal Asia/Jakarta, bukan UTC', () => {
    // 18 Des 2026 pukul 20.00 UTC = 19 Des 2026 pukul 03.00 WIB
    expect(tanggalWib(new Date('2026-12-18T20:00:00Z'))).toBe('20261219')
  })
})

describe('kodeBatchBerikutnya', () => {
  it('mulai dari 001 bila belum ada batch di tanggal itu', () => {
    expect(kodeBatchBerikutnya('20261219', [])).toEqual(['B-20261219-001'])
  })
  it('melanjutkan nomor terbesar di tanggal yang sama saja', () => {
    const ada = ['B-20261219-001', 'B-20261219-004', 'B-20261218-009', 'NGT-0412']
    expect(kodeBatchBerikutnya('20261219', ada, 2)).toEqual(['B-20261219-005', 'B-20261219-006'])
  })
})

describe('kodeBatchValid', () => {
  it('hanya menerima format B-YYYYMMDD-NNN', () => {
    expect(kodeBatchValid('B-20261219-001')).toBe(true)
    expect(kodeBatchValid('b-20261219-1')).toBe(false)
    expect(kodeBatchValid('NGT-0412')).toBe(false)
  })
})
