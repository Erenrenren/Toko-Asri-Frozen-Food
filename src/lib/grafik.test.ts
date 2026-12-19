import { describe, expect, test } from 'vitest'
import { batasAtas, irisanDonat, jalurArea, jalurHalus, titikGaris } from './grafik'

describe('batasAtas (skala sumbu Y yang bulat)', () => {
  test('naik ke langkah bulat berikutnya', () => {
    expect(batasAtas(726500)).toBe(800000)
    expect(batasAtas(1501000)).toBe(2000000)
    expect(batasAtas(36)).toBe(40)
  })
  test('nilai yang sudah bulat tidak berubah', () => {
    expect(batasAtas(1500000)).toBe(1500000)
    expect(batasAtas(2500)).toBe(2500)
    expect(batasAtas(10)).toBe(10)
  })
  test('lintas orde besaran', () => {
    expect(batasAtas(9100)).toBe(10000)
    expect(batasAtas(10001)).toBe(15000)
    expect(batasAtas(1250000000)).toBe(1500000000)
  })
  test('nol, negatif, dan bukan angka -> 1 (tidak pernah membagi dengan nol)', () => {
    expect(batasAtas(0)).toBe(1)
    expect(batasAtas(-5)).toBe(1)
    expect(batasAtas(Number.NaN)).toBe(1)
  })
  test('hasil selalu >= masukan', () => {
    for (const n of [1, 7, 99, 100, 101, 4999, 5000, 5001, 123456, 98765432]) expect(batasAtas(n)).toBeGreaterThanOrEqual(n)
  })
})

describe('titikGaris', () => {
  test('membentang penuh selebar kotak, nilai maks di atas', () => {
    expect(titikGaris([0, 5, 10], 100, 50)).toEqual([[0, 50], [50, 25], [100, 0]])
  })
  test('satu titik di tengah, nilai negatif dianggap nol', () => {
    expect(titikGaris([-4], 100, 50)).toEqual([[50, 50]])
  })
})

describe('jalurHalus & jalurArea', () => {
  test('kosong bila tidak ada titik', () => {
    expect(jalurHalus([])).toBe('')
    expect(jalurArea([], 10)).toBe('')
  })
  test('area ditutup ke garis dasar', () => {
    const d = jalurArea([[0, 10], [10, 0]], 20)
    expect(d.startsWith('M0,10 C5,10 5,0 10,0')).toBe(true)
    expect(d.endsWith('L10,20 L0,20 Z')).toBe(true)
  })
})

describe('irisanDonat', () => {
  test('panjang busur sebanding porsi dan menyambung tanpa celah', () => {
    const k = 2 * Math.PI * 10
    const [a, b] = irisanDonat([3, 1], 10)
    expect(a.panjang).toBeCloseTo(k * 0.75)
    expect(b.offset).toBeCloseTo(-k * 0.75)
    expect([a.persen, b.persen]).toEqual([75, 25])
  })
  test('total nol menghasilkan irisan kosong', () => {
    expect(irisanDonat([0, 0], 10).every((x) => x.panjang === 0)).toBe(true)
  })
})
